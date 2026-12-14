"""Links from a title back to the set it came from (Mediux, ThePosterDB, ...).

Kept in ``<config>/links.json`` so they survive a rescan, which rebuilds the item state. Only the link is
stored, never fetched: these are addresses to open in the browser. The application can add them itself
(a Mediux set that was applied) and the user can add one by hand for sources without an API.
"""
from __future__ import annotations

import json
import re
import threading
import time
from urllib.parse import urlsplit

from . import config
from .i18n import tr

MAX_PER_ITEM = 8
MAX_URL = 2000
MAX_LABEL = 120
MAX_PROVIDER = 40
_HOSTS = {"mediux.io": "MediUX", "theposterdb.com": "ThePosterDB", "www.theposterdb.com": "ThePosterDB"}

_lock = threading.RLock()
_cache: dict[str, list[dict]] | None = None


def _path():
    return config.CONFIG_DIR / "links.json"


def _load() -> dict[str, list[dict]]:
    global _cache
    with _lock:
        if _cache is None:
            try:
                data = json.loads(_path().read_text("utf-8"))
            except (OSError, ValueError):
                data = {}
            _cache = {str(k): [x for x in v if isinstance(x, dict)] for k, v in data.items() if isinstance(v, list)} if isinstance(data, dict) else {}
        return _cache


def _save(data: dict[str, list[dict]]) -> None:
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False), "utf-8")
    tmp.replace(path)


def _clean(provider: str, url: str, label: str) -> tuple[str, str, str]:
    url = (url or "").strip()
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname or re.search(r"\s", url) or len(url) > MAX_URL:
        raise ValueError(tr("Bitte einen vollständigen Link angeben (https://…)"))
    host = parts.hostname.lower()
    name = re.sub(r"\s+", " ", (provider or "").strip())[:MAX_PROVIDER] or _HOSTS.get(host) or host.removeprefix("www.") or "Link"
    return name, url, re.sub(r"\s+", " ", (label or "").strip())[:MAX_LABEL]


def get(item_id: str) -> list[dict]:
    """The links of one title, newest first."""
    return [dict(x) for x in _load().get(item_id, [])]


def add(item_id: str, provider: str, url: str, label: str = "") -> list[dict]:
    """Remember a link; the same address on the same title is moved to the front instead of added twice."""
    name, url, label = _clean(provider, url, label)
    with _lock:
        data = _load()
        rows = [dict(x) for x in data.get(item_id, []) if x.get("url") != url]
        rows.insert(0, {"provider": name, "url": url, "label": label, "ts": int(time.time())})
        data[item_id] = rows[:MAX_PER_ITEM]
        _save(data)
        return [dict(x) for x in data[item_id]]


def remove(item_id: str, url: str) -> list[dict]:
    with _lock:
        data = _load()
        url = (url or "").strip()
        rows = [x for x in data.get(item_id, []) if x.get("url") != url]
        if rows:
            data[item_id] = rows
        else:
            data.pop(item_id, None)
        _save(data)
        return [dict(x) for x in rows]


def reset() -> None:
    """Forget the in-memory copy (tests, or after the config folder was replaced)."""
    global _cache
    with _lock:
        _cache = None
