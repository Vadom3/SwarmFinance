"""Synchronize public CoinGecko identities separately from admin chart listings."""
import re
from urllib.parse import quote

from django.db import transaction
from django.db.models import Case, Q, When
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import SolanaAsset
from .providers import COINGECKO, ProviderConfig
from .transport import ProviderError, request_json
from .usage import measure

MINT = re.compile(r"[1-9A-HJ-NP-Za-km-z]{32,44}")
COIN_ID = re.compile(r"[A-Za-z0-9_-]{1,180}")


def source(asset):
    return "https://www.coingecko.com/en/coins/" + quote(asset.pk, safe="")


def identity(asset):
    return {"coin_id": asset.pk, "symbol": asset.symbol, "name": asset.name,
            "mint": asset.mint or None, "listed": asset.listed}


def sync_catalog():
    config = ProviderConfig.load()
    if config.plan not in COINGECKO or not config.gecko_key:
        raise ProviderError("auth")
    host, header = COINGECKO[config.plan]
    with measure(None, "monitoring"):
        rows = request_json(host, "/api/v3/coins/list?include_platform=true", {header: config.gecko_key})
    fresh = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        coin_id, symbol, name = (row.get(field) for field in ("id", "symbol", "name"))
        if not all(isinstance(s, str) and s.strip() for s in (coin_id, symbol, name)):
            continue
        platforms = row.get("platforms")
        mint = platforms.get("solana") if isinstance(platforms, dict) else None
        if coin_id == "solana":
            symbol, name, mint = "SOL", "Solana", ""
        elif not isinstance(mint, str) or not MINT.fullmatch(mint):
            continue
        if not COIN_ID.fullmatch(coin_id) or len(symbol.upper()) > 100 or len(name) > 255:
            continue
        fresh[coin_id] = SolanaAsset(coin_id=coin_id, symbol=symbol.strip().upper(), name=name.strip(), mint=mint)
    if "solana" not in fresh or len(fresh) < 2:
        raise ProviderError("incomplete")
    with transaction.atomic():
        existing = SolanaAsset.objects.in_bulk()
        if len(fresh) < sum(a.active for a in existing.values()) * .8:
            raise ProviderError("incomplete")
        for key in existing.keys() & fresh.keys():
            if existing[key].mint != fresh[key].mint:
                raise ProviderError("mint_changed")
        SolanaAsset.objects.bulk_create(
            list(fresh.values()), update_conflicts=True, unique_fields=["coin_id"],
            update_fields=["symbol", "name", "active"], batch_size=100)
        SolanaAsset.objects.filter(pk__in=existing.keys() - fresh.keys()).update(active=False, listed=False)
    return len(fresh)


@never_cache
@api_view(["GET"])
def assets(request):
    query = request.query_params.get("q", "").strip()
    rows = SolanaAsset.objects.filter(active=True)
    if not query:
        rows = rows.filter(listed=True)
    elif len(query) > 255:
        return Response(status=400)
    elif MINT.fullmatch(query):
        rows = rows.filter(mint=query)
    else:
        query = query.lstrip("$")
        exact = Q(symbol=query.upper()) | Q(name__iexact=query) | Q(coin_id=query.lower())
        rows = rows.filter(exact | Q(symbol__istartswith=query) | Q(name__icontains=query)).order_by(
            Case(When(exact, then=0), default=1), "-listed", "symbol", "coin_id")[:30]
    return Response([identity(asset) for asset in rows])
