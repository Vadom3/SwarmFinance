"""Fixed-origin JSON requests with sanitized provider errors."""
import json
from http.client import HTTPException, HTTPSConnection

from .usage import funded_body, provider_call


class ProviderError(Exception):
    pass


def request_json(host, path, headers, body=None):
    if host == "api.openai.com":
        body = funded_body(body)
        if body is None:
            raise ProviderError("budget")
    try:
        payload = _send(host, path, headers, body)
    except ProviderError:
        provider_call(host, body, None)
        raise
    provider_call(host, body, payload)
    return payload


def _send(host, path, headers, body):
    connection = HTTPSConnection(host, timeout=50 if body else 8)
    try:
        connection.request("POST" if body else "GET", path, body=body, headers=headers)
        response = connection.getresponse()
        if response.status != 200:
            if host == "api.x.com":
                code = {400: "x_query", 401: "x_auth", 402: "x_credits", 403: "x_auth", 429: "x_rate"}
                raise ProviderError(code.get(response.status, "x_failed"))
            code = {401: "auth", 403: "auth", 404: "model", 429: "quota"}.get(response.status, "provider")
            raise ProviderError(code)
        catalog = host in ("api.coingecko.com", "pro-api.coingecko.com") and (
            path == "/api/v3/coins/list?include_platform=true" or path.startswith("/api/v3/coins/markets?"))
        payload = json.loads(response.read(16_000_000 if catalog else 2_000_000))
        if not isinstance(payload, list if catalog else dict):
            raise ProviderError("x_failed" if host == "api.x.com" else "provider")
        return payload
    except (HTTPException, OSError, ValueError, RecursionError) as exc:
        raise ProviderError("x_failed" if host == "api.x.com" else "provider") from exc
    finally:
        connection.close()
