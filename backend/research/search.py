"""Search intent and citation handling for every chat role."""
import re
from urllib.parse import urlsplit

from .discovery import INTENT, KINDS

MODES = ("auto", "web", "x", "off")
SOCIAL = re.compile(r"\b(?:twitter\w*|tweets?|тві(?:т|тер)\w*|твиттер\w*|x\.com)\b|\b(?:on|in|на|у|в|z) x\b|\bfrom:@?\w+", re.I)
NEWS = re.compile(
    r"\b(?:price (?:mov\w*|action|drop|surge|change)|why (?:has|was|are|is)|pump\w*|dump\w*|"
    r"рух\w* ціни|змін\w* ціни|падіння|зростання|памп\w*|дамп\w*|зміна вартості|"
    r"zmian\w* cen\w*|ruch\w* cen\w*|spadek|wzrost)\b|"
    r"\b(?:чому|чого|через що|dlaczego|why)\b.*?\b(?:sol|solana|солан\w*|bonk|wif|dogwifhat)\b|"
    r"\b(?:analy[sz]e|analysis|should i buy|compare|проаналізуй\w*|аналіз\w*|варто куп\w*|порівняй\w*|"
    r"przeanalizuj|analiza|warto kupić|porównaj)\b|"
    r"\b(?:search|browse|look up|web|internet|news|latest|recent\w*|sources?|citations?|"
    r"announc\w*|updates?|headlines?|events?|what happened|why did|why is|"
    r"пошук\w*|пошукай|шукай|знайди|новин\w*|інтернет\w*|веб\w*|джерел\w*|"
    r"анонс\w*|поді[яїюй]|що сталося|що трапилося|останні\w*|свіж\w*|"
    r"wyszuk\w*|poszuk\w*|znajdź|wiadomoś\w*|najnowsz\w*|aktualnoś\w*|źród\w*|ogłosze\w*|wydarze\w*)\b"
    r"|(?:чому|dlaczego).*(?:ціна|зміни|впав|зріс|росте|пада|зрост|spad|wzro|zmieni|cen[ay])",
    re.I,
)
NO_SEARCH = re.compile(r"\b(?:no web|without search|do not search|don't search|без пошуку|без вебпошуку|без інтернету|не шукай|не шукайте|bez wyszukiwania|nie szukaj)\b", re.I)


def resolve_mode(text, mode="auto"):
    if mode != "auto":
        return mode
    if NO_SEARCH.search(text):
        return "off"
    if SOCIAL.search(text):
        return "x"
    return "web" if NEWS.search(text) or (INTENT.search(text) and KINDS.search(text)) else "off"


def search_options(mode):
    if mode == "off":
        return {}
    tool = {"type": "web_search", "search_context_size": "medium"}
    return {"tools": [tool], "tool_choice": "required"}


def source_for(annotation, mode):
    if not isinstance(annotation, dict) or annotation.get("type") != "url_citation":
        return None
    url = annotation.get("url")
    if not isinstance(url, str) or re.search(r"[\s\\\x00-\x1f]", url):
        return None
    try:
        parts = urlsplit(url)
        host = parts.hostname
        if not host or parts.scheme not in ("https", "http") or parts.username is not None:
            return None
        if parts.port is not None and parts.port not in (80, 443):
            return None
    except ValueError:
        return None
    if mode == "x" and not (
        host in ("x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com")
        and re.fullmatch(r"/(?:[A-Za-z0-9_]+|i/web)/status/[0-9]+/?", parts.path)
    ):
        return None
    title = annotation.get("title")
    return {"url": url, "title": (title.strip()[:240] if isinstance(title, str) else "") or host}


def cited_text(parts, mode):
    """Replace provider link markup with code-point anchors into the plain answer."""
    text, sources, citations = "", [], []
    indices = {}
    for part in parts:
        raw = part.get("text") or part.get("refusal")
        if not isinstance(raw, str) or not raw.strip():
            continue
        if text:
            text += "\n"
        cursor = 0
        spans = []
        for annotation in part.get("annotations") or []:
            source = source_for(annotation, mode)
            if not source:
                continue
            start, end = annotation.get("start_index"), annotation.get("end_index")
            if type(start) is not int or type(end) is not int or not 0 <= start <= end <= len(raw):
                start = end = len(raw)
            spans.append((start, end, source))
        for start, end, source in sorted(spans, key=lambda span: span[:2]):
            if start >= cursor:
                text += raw[cursor:start]
                segment = raw[start:end]
                if not re.fullmatch(r"\s*\(?\[[^\]]*\]\(https?://[^\s]+\)\)?\s*", segment):
                    text += segment
                cursor = end
            url = source["url"]
            if url not in indices:
                indices[url] = len(sources)
                sources.append(source)
            citations.append({"at": len(text), "source": indices[url]})
        text += raw[cursor:]
    return text, sources, citations
