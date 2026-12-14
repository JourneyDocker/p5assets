"""Persistent settings stored as JSON in the config directory."""
from __future__ import annotations

import copy
import json
import os
import threading
import uuid
from pathlib import Path

from .languages import DEFAULT_ORDER, LANGUAGES

CONFIG_DIR = Path(os.environ.get("P5_CONFIG_DIR", "/config"))
CONFIG_FILE = CONFIG_DIR / "config.json"
CACHE_DIR = CONFIG_DIR / "cache"
STAGING_DIR = CONFIG_DIR / "staging"

DEFAULTS: dict = {
    "onboarded": False,
    "client_id": "",
    "plex": {"url": "", "token": "", "server_name": ""},
    # [{key, title, type, enabled, world}]
    "libraries": [],
    # Welten (z. B. HD / 4K): eigener Assets-Ordner, Bibliotheken und Arr-Instanzen werden ihnen zugeordnet
    "worlds": [],
    # [{id, kind: sonarr|radarr, name, url, api_key, world}]
    "arr": [],
    # frei eingegebene Ordner: [{id, world, folder, title, type}]
    "assets": {
        "asset_folders": True,
        "convert_to_jpg": False,
        "ignore_specials": False,
        # new folders carry the provider ID (Name [tmdb-123]); off by default, only needed for an ID match in Kometa
        "provider_ids": False,
    },
    "apis": {"tmdb": "", "tvdb": "", "tvdb_pin": "", "fanart": "", "language": "de"},
    "scan_interval_minutes": 60,
    # Benachrichtigungen nach einem Scan (nur: Coming Soon / neu in „In Plex, Poster fehlt“ / Scan-Fehler)
    "notify": {
        "base_url": "",
        "on_release": True,        # a title that was not released yet is released now and has no poster
        "discord": {"enabled": False, "webhook": ""},
        "telegram": {"enabled": False, "token": "", "chat_id": ""},
        "ntfy": {"enabled": False, "url": "https://ntfy.sh", "topic": "", "token": ""},
    },
    "webhook": {"enabled": False, "token": ""},     # Sonarr/Radarr call p5assets when something is added (see hooks.py)
    "upcoming": {"enabled": True, "days": 60, "limit": 24},       # strip "Bald erscheinend" above the list: titles that come out within this many days
    "hidden_collections": [],   # ausgeblendete Plex-Collections (IDs „Bibliothek:Collection“)
    "news_version_seen": "",   # letzte Version, für die der kurze Update-Hinweis gezeigt wurde
    "seen_news": [],        # IDs der „Neu in diesem Update“-Einträge, die der Nutzer schon gesehen hat
    "config_version": 1,    # für künftige Umstellungen der Konfiguration
}

_lock = threading.RLock()
_config: dict | None = None


def _merge(base: dict, override: dict) -> dict:
    out = copy.deepcopy(base)
    for k, v in (override or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _merge(out[k], v)
        else:
            out[k] = v
    return out


def load() -> dict:
    global _config
    with _lock:
        if _config is None:
            CONFIG_DIR.mkdir(parents=True, exist_ok=True)
            data = {}
            if CONFIG_FILE.exists():
                try:
                    data = json.loads(CONFIG_FILE.read_text("utf-8"))
                except (OSError, ValueError):
                    data = {}
            _config = _merge(DEFAULTS, data)
            changed = normalize(_config, legacy_path=(data.get("assets") or {}).get("path"))
            if "upload_to_plex" in _config["plex"]:               # "Upload to Plex" was removed in 0.9.15: the old setting is dropped quietly
                del _config["plex"]["upload_to_plex"]
                changed = True
            if not _config["client_id"]:
                _config["client_id"] = f"p5assets-{uuid.uuid4()}"
                changed = True
            if changed:
                save(_config)
        return _config


# Farbton (HSL-Hue) pro Welt: Welt 1 standardmäßig grün, weitere automatisch andere Farben
WORLD_HUES = [140, 205, 355, 30, 270, 320, 170, 55, 240, 195]


def normalize(cfg: dict, legacy_path: str | None = None) -> bool:
    """Make worlds/arr/libraries consistent. Returns True if something was changed."""
    changed = False
    assets = cfg.setdefault("assets", {})
    if not isinstance(assets.get("provider_ids"), bool):
        assets["provider_ids"] = False; changed = True
    if not cfg["worlds"]:
        cfg["worlds"] = [{"id": "w1", "name": "Standard",
                          "assets_path": legacy_path or os.environ.get("P5_ASSETS_DIR", "/assets")}]
        changed = True
    for i, w in enumerate(cfg["worlds"]):
        if not w.get("id"):
            w["id"] = uuid.uuid4().hex[:8]; changed = True
        if not w.get("name"):
            w["name"] = f"World {i + 1}"; changed = True
        if not isinstance(w.get("hue"), int):
            w["hue"] = WORLD_HUES[i % len(WORLD_HUES)]; changed = True
        w.pop("color", None)
        depth = w.get("search_depth")
        if not isinstance(depth, int) or not 0 <= depth <= 6:
            w["search_depth"] = 3; changed = True
        if not isinstance(w.get("collections_dir"), str):
            w["collections_dir"] = ""; changed = True
        if not isinstance(w.get("mirror_coming_soon"), bool):
            w["mirror_coming_soon"] = True; changed = True
        known = {l[0] for l in LANGUAGES}
        langs_ok = isinstance(w.get("languages"), list) and all(isinstance(x, str) for x in w["languages"])
        if not langs_ok:
            w["languages"] = list(DEFAULT_ORDER); changed = True
        else:
            cleaned = [x for x in dict.fromkeys(w["languages"]) if x in known]
            if cleaned != w["languages"]:
                w["languages"] = cleaned; changed = True
        w.setdefault("assets_path", "")
    ids = {w["id"] for w in cfg["worlds"]}
    first = cfg["worlds"][0]["id"]
    for item in list(cfg["libraries"]) + list(cfg["arr"]):
        if item.get("world") not in ids:
            item["world"] = first; changed = True
    for a in cfg["arr"]:
        if not a.get("id"):
            a["id"] = uuid.uuid4().hex[:8]; changed = True
    if "custom" in cfg:      # "Titel anlegen" was removed: such folders now show up under "Verwaiste Ordner"
        del cfg["custom"]; changed = True
    return changed


def get() -> dict:
    return copy.deepcopy(load())


def save(cfg: dict) -> None:
    global _config
    with _lock:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        tmp = CONFIG_FILE.with_suffix(".tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)      # holds the Plex token and API keys: only the app's user may read it
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(json.dumps(cfg, indent=2, ensure_ascii=False))
        tmp.replace(CONFIG_FILE)
        _config = copy.deepcopy(cfg)


def update(patch: dict) -> dict:
    with _lock:
        cfg = _merge(load(), patch)
        normalize(cfg)
        save(cfg)
        return get()


SECRET_PATHS = [("plex", "token"), ("apis", "tmdb"), ("apis", "tvdb"), ("apis", "tvdb_pin"), ("apis", "fanart"), ("webhook", "token")]
NOTIFY_SECRETS = [("discord", "webhook"), ("telegram", "token"), ("ntfy", "token")]   # below cfg["notify"]
MASK = "********"


def public(cfg: dict | None = None) -> dict:
    """Config for the browser: secrets replaced by a mask."""
    cfg = copy.deepcopy(cfg or load())
    for section, key in SECRET_PATHS:
        val = cfg.get(section, {}).get(key, "")
        cfg[section][key] = MASK if val else ""
    for a in cfg.get("arr", []):
        a["api_key"] = MASK if a.get("api_key") else ""
    for ch, key in NOTIFY_SECRETS:
        sec = cfg.get("notify", {}).get(ch)
        if sec is not None:
            sec[key] = MASK if sec.get(key) else ""
    cfg.pop("client_id", None)
    return cfg


def strip_masked(patch: dict) -> dict:
    """Drop masked secrets from an incoming patch so they keep their value."""
    patch = copy.deepcopy(patch)
    for section, key in SECRET_PATHS:
        if patch.get(section, {}).get(key) == MASK:
            patch[section].pop(key)
    for ch, key in NOTIFY_SECRETS:
        if (patch.get("notify", {}).get(ch) or {}).get(key) == MASK:
            patch["notify"][ch].pop(key)
    if isinstance(patch.get("arr"), list):
        current = {a["id"]: a for a in load().get("arr", []) if a.get("id")}
        for a in patch["arr"]:
            if a.get("api_key") == MASK:
                a["api_key"] = current.get(a.get("id"), {}).get("api_key", "")
    return patch
