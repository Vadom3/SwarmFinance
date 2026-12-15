"""Server-only provider configuration and read-only access checks."""
import json
import os
import re
from dataclasses import dataclass, field
from http.client import HTTPException, HTTPSConnection

from django.conf import settings
from dotenv import dotenv_values

COINGECKO = {
    "demo": ("api.coingecko.com", "x-cg-demo-api-key"),
    "pro": ("pro-api.coingecko.com", "x-cg-pro-api-key"),
}


@dataclass(frozen=True)
class ProviderConfig:
    plan: str
    gecko_key: str = field(repr=False)
    openai_key: str = field(repr=False)
    model: str
    x_token: str = field(default="", repr=False)

    @classmethod
    def load(cls):
        local = dotenv_values(settings.BASE_DIR.parent / ".env", interpolate=False, encoding="utf-8-sig")

        def read(name, default=""):
            return (os.getenv(name, local.get(name, default)) or "").strip()

        return cls(
            read("COINGECKO_PLAN").lower(),
            read("COINGECKO_API_KEY"),
            read("OPENAI_API_KEY"),
            read("OPENAI_MODEL", "gpt-4o-mini"),
            read("X_BEARER_TOKEN"),
        )

    def issues(self):
        if self.plan not in COINGECKO:
            yield "Set COINGECKO_PLAN to demo or pro."
        for name, value in (("COINGECKO_API_KEY", self.gecko_key), ("OPENAI_API_KEY", self.openai_key)):
            if not value or not value.isascii() or not value.isprintable() or " " in value:
                yield f"Missing or invalid {name}."
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}", self.model):
            yield "Invalid OPENAI_MODEL."


def probe(host, path, headers, validate):
    # Fixed HTTPS origins only. Never forward credentials through a redirect.
    connection = HTTPSConnection(host, timeout=8)
    try:
        connection.request("GET", path, headers=headers)
        response = connection.getresponse()
        if response.status != 200:
            return f"HTTP {response.status}"
        payload = json.loads(response.read(1_000_000))
        if not isinstance(payload, dict) or not validate(payload):
            return "Unexpected response"
        return "OK"
    except (OSError, HTTPException):
        return "Connection failed or timed out"
    except (ValueError, RecursionError):
        return "Invalid response"
    finally:
        connection.close()


def access_checks(config):
    if any(config.issues()):
        raise ValueError("Invalid provider configuration")
    host, key_header = COINGECKO[config.plan]
    headers = {key_header: config.gecko_key}
    yield "CoinGecko SOL market", probe(
        host, "/api/v3/simple/price?ids=solana&vs_currencies=usd", headers,
        lambda data: isinstance(data.get("solana"), dict)
        and type(data["solana"].get("usd")) in (int, float),
    )
    yield "CoinGecko Solana pools", probe(
        host, "/api/v3/onchain/networks/solana/pools?page=1", headers,
        lambda data: isinstance(data.get("data"), list) and bool(data["data"])
        and isinstance(data["data"][0], dict) and bool(data["data"][0].get("id")),
    )
    yield "OpenAI model listed", probe(
        "api.openai.com", "/v1/models",
        {"Authorization": "Bearer " + config.openai_key},
        lambda data: isinstance(data.get("data"), list)
        and any(isinstance(item, dict) and item.get("id") == config.model for item in data["data"]),
    )
