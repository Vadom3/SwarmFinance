"""Bind references to catalog IDs before queuing research."""
import re
from collections import defaultdict

from django.db.models import Q
from django.db.models.functions import Lower

from .catalog import MINT
from .discovery import INTENT, KINDS
from .models import SolanaAsset

REFERENCE = re.compile(r"\$([^\s\[\](),;?!·]*)\[([a-zA-Z0-9_-]+)\]|\$([\w-]+)")
ADDRESS = re.compile(r"(?<!\w)" + MINT.pattern + r"(?!\w)")
WORD = re.compile(r"[\w-]+")
IGNORE = set("the a an about now price prices data token tokens crypto news today latest from for and or with "
             "solana-based market in to of vs on is why did what can you me i hi hey hello thanks please "
             "analyze analyse compare buy sell web day hour min ai usd x chart charts research search "
             "time based last minutes move at that how do who are show tell latest marked change".split())
ALIASES = {"солана": "solana", "солани": "solana", "солану": "solana", "бонк": "bonk", "віф": "dogwifcoin"}
LABELS = {
    "en": ("Which Solana asset do you mean? Select it with $ or send its mint.",
           "No matching Solana asset in this catalog. Check the mint or choose a token with $."),
    "uk": ("Який актив Solana ти маєш на увазі? Обери його через $ або надішли адресу токена.",
           "У каталозі Solana збігів немає. Перевір адресу або обери токен через $."),
    "pl": ("O który token Solana chodzi? Wybierz go przez $ lub podaj adres mint.",
           "Brak pasującego aktywa Solana w katalogu. Sprawdź adres lub wybierz token przez $."),
}


def resolve(text, corrections=None):
    active = SolanaAsset.objects.filter(active=True)
    found = {}
    text = re.sub(r"^@(?:Market Analyst|Price Movement Analyst|\S+)", "", text, flags=re.I)
    refs = list(REFERENCE.finditer(text))
    text = REFERENCE.sub(" ", text)
    comparing = INTENT.search(text)
    if comparing:
        # A network qualifier should not add native SOL to the user's list.
        text = re.sub(r"\b(?:on|in|на|в|у|екосистемі|sieci|na)\s+solana\b", " ", text, flags=re.I)
        if KINDS.search(text):
            text = re.sub(r"\bsolana(?=[ -]+(?:token|coin|meme|asset|ecosystem|crypto))", " ", text, flags=re.I)
            text = re.sub(r"\b(?:token\w*|(?:meme)?coins?|токен\w*|(?:мем)?коїн\w*|монет\w*)\s+solana\b",
                          " ", text, flags=re.I)
    mints = ADDRESS.findall(text)
    text = ADDRESS.sub(" ", text)
    words = WORD.findall(text)
    tickers = {w.upper() for w in words if w.lower() not in IGNORE and len(w) > 1}
    tickers.update(m[3].upper() for m in refs if m[3])
    ids = {m[2] for m in refs if m[2]}
    ids.update(ALIASES[w.lower()] for w in words if w.lower() in ALIASES)
    # Exact multi-word names take priority over their component words.
    names = {w.lower() for w in tickers}
    for size in (2, 3, 4):
        names.update(" ".join(words[i:i+size]).lower() for i in range(len(words) - size + 1)
                     if words[i].lower() not in IGNORE and words[i+size-1].lower() not in IGNORE)
    by_symbol, by_name, by_mint = defaultdict(list), defaultdict(list), defaultdict(list)
    candidates = active.annotate(lower_name=Lower("name")).filter(
        Q(symbol__in=tickers) | Q(lower_name__in=names) | Q(mint__in=mints) | Q(pk__in=ids))
    by_id = {}
    for asset in candidates:
        by_id[asset.pk] = asset
        by_symbol[asset.symbol].append(asset)
        by_name[asset.name.lower()].append(asset)
        by_mint[asset.mint].append(asset)

    def choose(term, matches):
        if corrections and term.casefold() in corrections:
            found[corrections[term.casefold()]] = True
            return
        if len(matches) > 1:
            listed = [a for a in matches if a.listed]
            if len(listed) == 1:
                matches = listed
        if len(matches) != 1:
            return {"term": term, "choices": [a.pk for a in matches[:6]]}
        found[matches[0].pk] = True

    for mint in mints:
        issue = choose(mint, by_mint[mint])
        if issue:
            return issue
    for ref in refs:
        if ref[2]:
            selected = by_id.get(ref[2])
            if not selected or (ref[1] and selected.symbol != ref[1].upper()):
                issue = choose(ref[0], [])
                if issue:
                    return issue
                continue
            found[selected.pk] = True
        else:
            if ref[3].isdecimal() or any(a.pk in found for a in by_symbol[ref[3].upper()]):
                continue
            issue = choose(ref[3], by_symbol[ref[3].upper()])
            if issue:
                return issue
    prefixes = {"analyze", "analyse", "compare", "price", "token", "buy", "sell", "about", "vs", "of",
                "проаналізуй", "порівняй", "ціна", "токен", "купити", "про", "przeanalizuj", "porównaj", "cena"}
    index = 0
    while index < len(words):
        word = words[index]
        if word.lower() in IGNORE:
            index += 1
            continue
        if comparing and (INTENT.fullmatch(word) or word.isdecimal() or word.lower() in {
                "volume", "liquidity", "risk", "market", "cap", "memes", "meme", "coins", "memecoins",
                "memecoin", "assets", "by", "best", "top", "growth", "low", "high", "tokeny",
                "two", "three", "four", "five", "volatility", "lowest", "highest", "most", "only"}):
            index += 1
            continue
        alias = ALIASES.get(word.lower())
        size = 1
        matches = []
        for n in range(min(4, len(words) - index), 1, -1):
            matches = by_name[" ".join(words[index:index+n]).lower()]
            if matches:
                size = n
                break
        if not matches:
            matches = ([by_id[alias]] if alias in by_id else
                       by_name[word.lower()] if word.lower() == "solana" else
                       by_symbol[word.upper()] or by_name[word.lower()])
        prefix = words[index - 1].lower() if index else ""
        if comparing and not matches and re.fullmatch(r"[A-Z]{2,15}", word) and word not in {"DEX", "NFT", "USD"}:
            issue = choose(word, [])
            if issue:
                return issue
            index += 1
            continue
        named = prefix in prefixes or (found and prefix in {"and", "і", "та", "i", "oraz"})
        if matches and (size > 1 or alias or word.isupper() or word.istitle() or named
                        or any(a.listed for a in matches) or len(words) == 1):
            if not any(a.pk in found for a in matches):
                issue = choose(word, matches)
                if issue:
                    return issue
        index += size
    return {"ids": list(found)}


def clarification(selection, language):
    options = SolanaAsset.objects.filter(pk__in=selection["choices"])
    ambiguous, missing = LABELS.get(language, LABELS["en"])
    lines = [selection["term"], ambiguous if selection["choices"] else missing]
    lines.extend(f"{a.name} · {a.symbol} · {a.mint or a.pk}" for a in options)
    return "\n".join(lines)
