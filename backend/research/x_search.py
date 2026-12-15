"""Public X Recent Search. Only send explicit public terms to X."""
import json
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

from .transport import ProviderError, request_json

HANDLE = re.compile(r"(?<![\w@])@([a-zA-Z0-9_]{1,15})(?!\w)")
TICKER = re.compile(r"(?<!\w)\$([a-zA-Z][a-zA-Z0-9]{0,14})(?!\w)")
PHRASE = re.compile(r'["“«]([\w .-]{2,64})["”»]')
TOPICS = {
    "Solana": r"sol|solana|солан[аиіуеою]?",
    "BONK": r"bonk",
    "WIF": r"wif|dogwifhat",
    "Jupiter": r"jup|jupiter",
    "Bitcoin": r"btc|bitcoin|біткоїн\w*",
    "Ethereum": r"eth|ethereum",
}
AGENT_NAMES = {
    "coordinator": ("Coordinator", "Координатор", "Koordynator"),
    "researcher": ("Researcher", "Дослідник", "Badacz"),
    "market": ("Market Analyst", "Ринковий аналітик", "Analityk rynku"),
    "movement": ("Price Movement Analyst", "Аналітик руху цін", "Analityk zmian cen"),
}


def search_params(text, role, names, now):
    text = text.strip()
    for agent in (names.get(role), *AGENT_NAMES[role]):
        if agent and re.match(r"^@" + re.escape(agent) + r"(?=[\s,:!?]|$)", text, re.I):
            text = text[len(agent) + 1:]
            break
    text = re.sub(r"\bfrom:@?(\w{1,15})\b", r"@\1", text, flags=re.I)
    handles = list(dict.fromkeys(handle.lower() for handle in HANDLE.findall(text)))
    terms = [f'from:{handle}' for handle in handles[:3]]
    authors = " OR ".join(terms)
    filters = [f"({authors})" if len(terms) > 1 else authors] if authors else []
    topics = [f'"{p.strip()}"' for p in PHRASE.findall(text) if p.strip()]
    topics.extend(f'"{ticker.upper()}"' for ticker in TICKER.findall(text))
    if not topics:
        words = HANDLE.sub("", text)
        topics = [f'"{term}"' for term, pattern in TOPICS.items()
                  if re.search(r"\b(?:" + pattern + r")\b", words, re.I)]
    topics = list(dict.fromkeys(topics))[:4]
    if topics:
        filters.append("(" + " OR ".join(topics) + ")" if len(topics) > 1 else topics[0])
    if not filters:
        raise ProviderError("x_query")
    params = {
        "query": " ".join(filters + ["-is:retweet"]),
        "max_results": 10, "sort_order": "recency",
        "tweet.fields": "author_id,created_at", "expansions": "author_id", "user.fields": "username",
    }
    window = re.search(r"\b(\d{1,3})\s*(hours?|hrs?|h|год\w*|godz\w*|days?|дн\w*|день|dni|dzień)\b", text, re.I)
    if window:
        hours = int(window[1]) * (24 if window[2].lower().startswith(("d", "д")) else 1)
        if not 1 <= hours <= 168:
            raise ProviderError("x_query")
        if hours < 168:
            params["start_time"] = (now - timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return params


def recent_posts(token, text, role, names):
    if not token.isascii() or not token.isprintable() or " " in token:
        raise ProviderError("x_auth")
    now = datetime.now(timezone.utc)
    params = search_params(text, role, names, now)
    payload = request_json("api.x.com", "/2/tweets/search/recent?" + urlencode(params),
                           {"Authorization": "Bearer " + token})
    if payload.get("errors") and not payload.get("data"):
        raise ProviderError("x_failed")
    users = {u.get("id"): u.get("username") for u in payload.get("includes", {}).get("users", [])}
    posts = {}
    for post in payload.get("data") or []:
        username = users.get(post.get("author_id"))
        post_id = post.get("id")
        body = post.get("text")
        if not (isinstance(username, str) and re.fullmatch(r"[a-zA-Z0-9_]{1,15}", username)
                and isinstance(post_id, str) and re.fullmatch(r"[0-9]{1,19}", post_id)
                and isinstance(body, str) and body.strip()):
            continue
        try:
            stamp = datetime.fromisoformat(post["created_at"].replace("Z", "+00:00"))
            if not now - timedelta(days=7) <= stamp <= now + timedelta(minutes=1):
                continue
        except (ValueError, KeyError, TypeError, AttributeError):
            continue
        posts[post_id] = {
            "url": f"https://x.com/{username}/status/{post_id}", "author": username,
            "published_at": stamp.isoformat(), "text": body[:1500],
        }
    if not posts:
        raise ProviderError("x_empty" if not payload.get("data") else "x_failed")
    return list(posts.values())


def synthesis_options(posts):
    # The model selects source numbers. It never supplies the links.
    properties = {"summary": {"type": "string"}, "post": {"type": "integer", "enum": list(range(len(posts)))}}
    item = {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}
    schema = {"type": "object", "properties": {"findings": {"type": "array", "items": item}},
              "required": ["findings"], "additionalProperties": False}
    return {"text": {"format": {"type": "json_schema", "name": "x_findings", "strict": True, "schema": schema}}}


def render_findings(text, posts):
    try:
        findings = json.loads(text)["findings"]
        if not isinstance(findings, list):
            raise ValueError
        answer, sources, citations = "", [], []
        seen = {}
        for finding in findings:
            index, summary = finding["post"], finding["summary"]
            if type(index) is not int or not 0 <= index < len(posts) or not isinstance(summary, str):
                raise ValueError
            if not summary.strip():
                continue
            post = posts[index]
            if index not in seen:
                seen[index] = len(sources)
                sources.append({"url": post["url"], "title": "@" + post["author"],
                                "published_at": post["published_at"]})
            answer += ("\n\n" if answer else "") + summary.strip()
            citations.append({"at": len(answer), "source": seen[index]})
    except (ValueError, TypeError, KeyError) as exc:
        raise ProviderError("x_failed") from exc
    if not answer:
        raise ProviderError("x_empty")
    return answer, sources, citations
