import asyncio

import pytest
from fastapi.testclient import TestClient

from app import main, providers, scanner, styles


def test_sanitize_keeps_only_known_values_in_range():
    out = styles.sanitize({"font": "oswald", "upper": True, "mode": "text", "titleScale": 99, "titleY": -3,
                           "color": "#ABCDEF", "evil": "x", "gap": True})
    assert out == {"font": "oswald", "upper": True, "mode": "text", "titleScale": 2.0, "titleY": 0.0, "color": "#abcdef"}
    assert styles.sanitize("nope") == {}
    assert styles.sanitize({"font": "comic-sans", "color": "red"}) == {}
    assert styles.sanitize({"color": None}) == {"color": None}


def test_sanitize_blend():
    assert styles.sanitize({"blend": "dark", "blendAmount": 5, "blendHeight": 0.01}) == {"blend": "dark", "blendAmount": 1.0, "blendHeight": 0.1}
    assert styles.sanitize({"blend": "red"}) == {}


def test_sanitize_season_position():
    assert styles.sanitize({"seasonPos": "free", "seasonY": 2}) == {"seasonPos": "free", "seasonY": 0.97}
    assert styles.sanitize({"seasonPos": "left"}) == {}


def test_sanitize_trim_and_title_height_range():
    assert styles.sanitize({"trim": False, "titleY": 1.5}) == {"trim": False, "titleY": 1.0}
    assert styles.sanitize({"trim": "yes"}) == {}


def test_sanitize_logo_colour():
    assert styles.sanitize({"logoColorMode": "color", "logoColor": "#FFAA00"}) == {"logoColorMode": "color", "logoColor": "#ffaa00"}
    assert styles.sanitize({"logoColorMode": "x", "logoColor": "red"}) == {}
    p = builder_store.sanitize("hd-abc", {"posters": {"poster": {"ov": {"logoColorMode": "color", "logoColor": "#000000"}}}})
    assert p["posters"]["poster"]["ov"] == {"logoColorMode": "color", "logoColor": "#000000"}


def test_sanitize_title_off_and_season_text_switch():
    assert styles.sanitize({"mode": "none", "seasonOn": False}) == {"mode": "none", "seasonOn": False}
    assert styles.sanitize({"mode": "bogus", "seasonOn": "no"}) == {}
    p = builder_store.sanitize("hd-abc", {"posters": {"poster": {"ov": {"mode": "none", "seasonOn": False}}}})
    assert p["posters"]["poster"]["ov"] == {"mode": "none", "seasonOn": False}


def test_presets_roundtrip_and_limits(tmp_path, monkeypatch):
    monkeypatch.setattr(styles.config, "CONFIG_DIR", tmp_path)
    assert styles.load() == {"presets": {}, "default": None}
    assert styles.save_preset("  Dark  ", {"font": "anton"})
    assert styles.load()["presets"] == {"Dark": {"font": "anton"}}
    assert not styles.save_preset("   ", {})
    styles.delete_preset("Dark")
    assert styles.load()["presets"] == {}
    for i in range(styles.MAX_PRESETS):
        assert styles.save_preset(f"p{i}", {})
    assert not styles.save_preset("one too many", {})
    assert styles.save_preset("p0", {"font": "lato"})  # overwriting an existing one is fine


def test_collect_sorts_by_language_then_score_and_reports_errors():
    status = {"A": {"state": "nokey", "count": 0, "error": None}, "B": {"state": "nokey", "count": 0, "error": None}}
    res = providers._collect(status, {"A": 1, "B": 2},
                             [[{"lang": "en", "score": 1}, {"lang": "de", "score": 1}, {"lang": "de", "score": 5}], RuntimeError("boom")],
                             ["de", "en"])
    assert [(i["lang"], i["score"]) for i in res] == [("de", 5), ("de", 1), ("en", 1)]
    assert status["A"]["state"] == "ok" and status["A"]["count"] == 3
    assert status["B"]["state"] == "error" and "boom" in status["B"]["error"]


def test_search_logos_merges_providers(monkeypatch):
    async def tm(*a, **k):
        return [{"url": "t", "lang": "en", "score": 1}]

    async def fa(*a, **k):
        return [{"url": "f", "lang": "de", "score": 1}]

    async def tv(*a, **k):
        raise RuntimeError("tvdb down")

    async def find(*a, **k):
        return "603"

    monkeypatch.setattr(providers, "tmdb_logos", tm)
    monkeypatch.setattr(providers, "fanart_logos", fa)
    monkeypatch.setattr(providers, "tvdb_logos", tv)
    monkeypatch.setattr(providers, "tmdb_find_id", find)
    res = asyncio.run(providers.search_logos({"tmdb": "k", "fanart": "k", "tvdb": "k"}, "movie", {}, "X", 2000, ["de", "en"]))
    assert [i["url"] for i in res["images"]] == ["f", "t"]
    assert "TVDB" in res["errors"]
    assert [l["code"] for l in res["languages"]] == ["de", "en"]


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(styles.config, "CONFIG_DIR", tmp_path)
    monkeypatch.setitem(scanner.STATE, "items", [{"id": "w:1", "world": "hd", "title": "Alpha", "year": 2020, "type": "movie", "ids": {}}])
    return TestClient(main.app)


def test_style_endpoints(client):
    assert client.get("/api/styles").json() == {"presets": {}, "default": None}
    r = client.put("/api/styles/presets/Mine", json={"style": {"font": "cinzel", "titleY": 0.4, "x": 1}})
    assert r.status_code == 200 and r.json()["presets"] == {"Mine": {"font": "cinzel", "titleY": 0.4}}
    assert client.put("/api/styles/presets/%20", json={"style": {}}).status_code in (400, 404)
    assert client.put("/api/styles/last", json={"style": {"mode": "text"}}).status_code in (404, 405)      # no global "last look" any more
    assert client.put("/api/styles/default", json={"name": "nope"}).status_code == 404
    assert client.put("/api/styles/default", json={"name": "Mine"}).json()["default"] == "Mine"
    assert client.get("/api/styles").json()["default"] == "Mine"
    gone = client.delete("/api/styles/presets/Mine").json()
    assert gone["presets"] == {} and gone["default"] is None           # deleting the default preset brings back the built-in values


def test_logos_endpoint_needs_keys_and_returns_result(client, monkeypatch):
    monkeypatch.setattr(main.config, "get", lambda: {"apis": {"tmdb": "", "tvdb": "", "fanart": ""}, "worlds": []})
    assert client.get("/api/items/w:1/logos").status_code == 400

    async def fake(apis, kind, ids, title, year, order=None):
        return {"images": [{"url": "u", "lang": "en"}], "providers": [{"name": "TMDb", "state": "ok", "count": 1}], "errors": {}}

    monkeypatch.setattr(main.config, "get", lambda: {"apis": {"tmdb": "k", "tvdb": "", "fanart": ""}, "worlds": []})
    monkeypatch.setattr(main.providers, "search_logos", fake)
    assert client.get("/api/items/w:1/logos").json()["images"][0]["url"] == "u"


def test_poster_count_is_series_poster_plus_every_season():
    base = {"id": "w:9", "world": "hd", "type": "show", "title": "S", "year": 2020, "folder": "S", "library_title": "", "missing": 0,
            "updated": 0, "in_plex": True, "sources": [], "dupes": [], "slots": {}, "ids": {}}
    seasons = [{"number": n, "title": "", "rating_key": None, "thumb": ""} for n in (0, 1, 2)]
    assert main._public_item({**base, "seasons": seasons})["poster_count"] == 4
    assert main._public_item({**base, "seasons": []})["poster_count"] == 1


# ----------------------------------------------------------- builder memory ---
import io

from PIL import Image

from app import builder_store, kometa


def _png(color=(255, 0, 0, 255), size=(20, 10)) -> bytes:
    b = io.BytesIO()
    Image.new("RGBA", size, color).save(b, "PNG")
    return b.getvalue()


@pytest.fixture()
def store(tmp_path, monkeypatch):
    monkeypatch.setattr(builder_store.config, "CONFIG_DIR", tmp_path)
    return tmp_path


def test_project_is_sanitized_and_roundtrips(store):
    name = builder_store.put_file("hd-abc", _png())
    assert name and name.endswith(".png")
    url = builder_store.file_url("hd-abc", name)
    raw = {"look": {"font": "oswald", "evil": 1}, "allTitle": False, "titleText": "T" * 500,
           "logo": {"url": url, "preview": url, "source": "x"},
           "posters": {"poster": {"bg": {"url": "https://image.tmdb.org/t/p/original/a.jpg", "name": "n"}, "line": "Season One", "color": "#ABCDEF",
                                  "fit": {"zoom": 9, "x": -1, "fill": "blur", "color": "zzz"}, "ov": {"titleY": 5, "logo": {"url": "javascript:alert(1)"}, "bad": 1}},
                       "../evil": {"bg": None}, "season-2": "nope"}}
    p = builder_store.save("hd-abc", raw)
    assert p["look"] == {"font": "oswald"} and p["allTitle"] is False and len(p["titleText"]) == 120
    assert list(p["posters"]) == ["poster"]
    poster = p["posters"]["poster"]
    assert poster["color"] == "#abcdef" and poster["fit"] == {"zoom": 4.0, "x": 0.0, "y": 0.5, "fill": "blur", "color": "#12161c"}
    assert poster["ov"] == {"titleY": 1.0} and poster["bg"]["url"].startswith("https://")
    assert builder_store.load("hd-abc") == p
    assert builder_store.file_path("hd-abc", name) is not None


def test_unused_files_are_removed_and_urls_of_other_titles_rejected(store):
    keep = builder_store.put_file("hd-abc", _png())
    drop = builder_store.put_file("hd-abc", _png((0, 255, 0, 255)))
    other = builder_store.file_url("hd-zzz", keep)
    p = builder_store.save("hd-abc", {"logo": {"url": builder_store.file_url("hd-abc", keep)}, "posters": {"poster": {"bg": {"url": other}}}})
    assert p["posters"]["poster"]["bg"] is None
    assert builder_store.file_path("hd-abc", keep) and not builder_store.file_path("hd-abc", drop)


def test_put_file_rejects_non_images_and_bad_names(store):
    assert builder_store.put_file("hd-abc", b"not an image") is None
    assert builder_store.file_path("hd-abc", "../../config.json") is None
    with pytest.raises(ValueError):
        builder_store.load("../x")


def test_prune_keeps_recent_and_present_titles(store):
    for i in ("hd-old", "hd-new", "hd-here"):
        builder_store.save(i, {"posters": {}})
    import os
    import time
    old = time.time() - 40 * 86400
    for i in ("hd-old", "hd-here"):
        os.utime(store / "builder" / i, (old, old))
    assert builder_store.prune({"hd-here"}) == 1
    assert builder_store.load("hd-old") is None and builder_store.load("hd-new") and builder_store.load("hd-here")


def test_builder_endpoints(store, monkeypatch):
    monkeypatch.setitem(scanner.STATE, "items", [{"id": "hd-abc", "world": "hd", "title": "A", "year": 2020, "type": "show", "ids": {}}])
    c = TestClient(main.app)
    assert c.get("/api/items/hd-abc/builder").json() == {"project": None}
    up = c.post("/api/items/hd-abc/builder/file", files={"file": ("l.png", _png(), "image/png")})
    assert up.status_code == 200
    assert c.post("/api/items/hd-abc/builder/file", files={"file": ("l.png", b"nope", "image/png")}).status_code == 400
    assert c.get(up.json()["url"]).status_code == 200
    assert c.put("/api/items/hd-abc/builder", json={"posters": {"season-1": {"line": "Season One"}}}).json()["project"]["posters"]["season-1"]["line"] == "Season One"
    assert c.get("/api/items/hd-abc/builder").json()["project"]["v"] == 1
    assert c.delete("/api/items/hd-abc/builder").json() == {"ok": True}
    assert c.get("/api/items/hd-abc/builder").json() == {"project": None}
    assert c.get("/api/items/nope/builder").status_code == 404


def test_tmdb_404_is_no_error(monkeypatch):
    import httpx

    async def fake_get(key, path, **params):
        raise httpx.HTTPStatusError("x", request=httpx.Request("GET", "https://x"), response=httpx.Response(404))

    monkeypatch.setattr(providers, "tmdb_get", fake_get)
    assert asyncio.run(providers.tmdb_posters("k", ["de"], "show", "1", 0)) == []
    assert asyncio.run(providers.tmdb_logos("k", ["de"], "show", "1")) == []

    async def boom(key, path, **params):
        raise httpx.HTTPStatusError("x", request=httpx.Request("GET", "https://x"), response=httpx.Response(401))

    monkeypatch.setattr(providers, "tmdb_get", boom)
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(providers.tmdb_posters("k", ["de"], "show", "1", 0))


def test_sanitize_tint_and_wide_zoom():
    assert styles.sanitize({"tint": "duotone", "tintA": "#ABCDEF", "tintB": "nope", "tintAmount": 7}) == {"tint": "duotone", "tintA": "#abcdef", "tintAmount": 1.0}
    p = builder_store.sanitize("hd-abc", {"posters": {"poster": {"fit": {"zoom": 0.01}, "ov": {"tint": "mono", "tintAmount": 0.5}}}})
    assert p["posters"]["poster"]["fit"]["zoom"] == 0.3 and p["posters"]["poster"]["ov"] == {"tint": "mono", "tintAmount": 0.5}


def test_search_source_merges_and_marks_flat(monkeypatch):
    async def stills(key, tmdb_id, seasons):
        return [{"source": "TMDb", "url": "u1", "lang": "xx", "score": -1001}, {"source": "TMDb", "url": "u2", "lang": "xx", "score": -2001}]

    async def find(*a, **k):
        return "603"

    monkeypatch.setattr(providers, "tmdb_stills", stills)
    monkeypatch.setattr(providers, "tmdb_find_id", find)
    res = asyncio.run(providers.search_source("stills", {"tmdb": "k"}, "show", {}, "T", 2020, 1, [0, 1, 2]))
    assert res["flat"] is True and [i["url"] for i in res["images"]] == ["u1", "u2"]
    assert [p["name"] for p in res["providers"]] == ["TMDb"]
    res = asyncio.run(providers.search_source("seasonart", {"fanart": ""}, "show", {}, "T", 2020, None, []))
    assert res["images"] == [] and {p["name"] for p in res["providers"]} == {"fanart.tv", "TVDB"} and res["flat"] is False


def test_fanart_seasonart_filters_season(monkeypatch):
    class R:
        status_code = 200

        def raise_for_status(self):
            pass

        def json(self):
            return {"seasonthumb": [{"url": "https://assets.fanart.tv/fanart/a.jpg", "season": "1", "lang": "en", "likes": "2"},
                                    {"url": "https://assets.fanart.tv/fanart/b.jpg", "season": "2", "lang": "en", "likes": "1"}]}

    class C:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, *a, **k):
            return R()

    monkeypatch.setattr(providers.httpx, "AsyncClient", C)
    thumbs = asyncio.run(providers.fanart_seasonart("k", "show", {"tvdb": "9"}, 2))
    assert [i["url"][-5:] for i in thumbs] == ["b.jpg"] and thumbs[0]["landscape"] and thumbs[0]["label"] == "S02"
    assert [i["label"] for i in asyncio.run(providers.fanart_seasonart("k", "show", {"tvdb": "9"}, None))] == ["S01", "S02"]
    assert asyncio.run(providers.fanart_seasonart("k", "movie", {"tvdb": "9"}, None)) == []


def test_sources_endpoint(store, monkeypatch):
    item = {"id": "hd-abc", "world": "hd", "title": "A", "year": 2020, "type": "show", "ids": {}, "rating_key": "10",
            "seasons": [{"number": 1, "rating_key": "11"}], "slots": {"poster": {}, "season-1": {}}}
    monkeypatch.setitem(scanner.STATE, "items", [item])
    monkeypatch.setattr(main.config, "get", lambda: {"apis": {"tmdb": "", "tvdb": "", "fanart": ""}, "worlds": []})
    c = TestClient(main.app)
    for gone in ("bogus", "plex", "cast", "figures"):
        assert c.get(f"/api/items/hd-abc/sources/{gone}").status_code == 404
    assert c.get("/api/items/hd-abc/sources/stills", params={"slot": "poster"}).status_code == 400      # no API keys
    assert c.get("/api/items/hd-abc/plex-photo", params={"path": "/library/metadata/1/art/1"}).status_code in (404, 405, 422)


def test_sanitize_edge_cut():
    assert styles.sanitize({"edgeCut": 0.5}) == {"edgeCut": 0.15}
    assert styles.sanitize({"edgeCut": -1}) == {"edgeCut": 0.0}


def test_tmdb_id_endpoint(monkeypatch):
    items = [{"id": "hd-1", "world": "hd", "title": "A", "year": 2020, "type": "movie", "ids": {"tmdb": "603"}},
             {"id": "hd-2", "world": "hd", "title": "B", "year": 2021, "type": "show", "ids": {"tvdb": "9"}}]
    monkeypatch.setitem(scanner.STATE, "items", items)
    c = TestClient(main.app)
    monkeypatch.setattr(main.config, "get", lambda: {"apis": {"tmdb": "k", "tvdb": "", "fanart": ""}, "worlds": []})
    assert c.get("/api/items/hd-1/tmdb-id").json() == {"id": "603"}

    async def find(key, ids, kind, title, year):
        return "84773"

    monkeypatch.setattr(main.providers, "tmdb_find_id", find)
    assert c.get("/api/items/hd-2/tmdb-id").json() == {"id": "84773"}
    monkeypatch.setattr(main.config, "get", lambda: {"apis": {"tmdb": "", "tvdb": "", "fanart": ""}, "worlds": []})
    assert c.get("/api/items/hd-2/tmdb-id").json() == {"id": None}


# ------------------------------------------------------------- collections ---
def _film(i, title, year, collections, poster=True):
    return {"id": f"hd-{i}", "world": "hd", "title": title, "year": year, "type": "movie", "folder": f"{title} ({year})", "library_title": "Filme",
            "sources": ["Plex"], "letter": title[0], "_nt": title.lower(), "_fl": title.lower(), "updated": 0, "dupes": [], "seasons": [], "ids": {},
            "missing": 0 if poster else 1, "missing_plex": 0, "in_plex": True, "coming_soon": False, "collections": collections,
            "slots": {"poster": {"exists": poster, "mtime": 5 if poster else 0}}}


def test_collection_key_projects_and_counts(store, monkeypatch):
    col = [{"id": "1:77", "title": "Odyssey Saga"}]
    films = [_film(1, "Part One", 2001, col), _film(2, "Part Two", 2003, col, poster=False), _film(3, "Alone", 2010, [])]
    monkeypatch.setitem(scanner.STATE, "items", films)
    monkeypatch.setattr(main, "_world", lambda w=None: {"id": "hd", "name": "HD", "assets_path": "/nonexistent"})
    monkeypatch.setattr(main, "_hidden_collections", lambda: frozenset())
    c = TestClient(main.app)
    detail = c.get("/api/collection", params={"id": "1:77"}).json()
    key = detail["builder_key"]
    assert key == builder_store.collection_key("1:77") and key.startswith("col-") and [m["id"] for m in detail["members"]] == ["hd-1", "hd-2"]
    # the look of a collection is kept under that key; its posters are keyed by film id
    body = {"posters": {"hd-1": {"title": "Part One", "ov": {"mode": "text"}}, "hd-2": {"title": "T" * 500}}}
    saved = c.put(f"/api/items/{key}/builder", json=body).json()["project"]
    assert saved["posters"]["hd-1"]["title"] == "Part One" and saved["posters"]["hd-1"]["ov"] == {"mode": "text"} and len(saved["posters"]["hd-2"]["title"]) == 120
    assert c.get(f"/api/items/{key}/builder").json()["project"]["v"] == 1
    assert c.put("/api/items/col-nothex/builder", json=body).status_code == 404          # not a collection key and no title
    up = c.post(f"/api/items/{key}/builder/file", files={"file": ("l.png", _png(), "image/png")})
    assert up.status_code == 200 and c.get(up.json()["url"]).status_code == 200
    assert c.delete(f"/api/items/{key}/builder").json() == {"ok": True}
    # the overview: members carry the poster state; the stats count the collection
    over = c.get("/api/collections", params={"world": "hd"}).json()["collections"]
    assert over[0]["total"] == 2 and over[0]["with_poster"] == 1 and over[0]["members"][0]["v"] == 5
    assert c.get("/api/items", params={"world": "hd"}).json()["stats"]["counts"]["collections"] == 1


def test_prune_keeps_collection_looks(store):
    key = builder_store.collection_key("1:77")
    builder_store.save(key, {"posters": {}})
    import os
    import time
    old = time.time() - 40 * 86400
    os.utime(store / "builder" / key, (old, old))
    assert builder_store.prune({key}) == 0 and builder_store.prune({"hd-x"}) == 1


def test_scan_reads_show_collections_and_ignores_season_members():
    class FakePlex:
        async def items(self, section):
            return [{"ratingKey": "11", "title": "Series One", "Location": [{"path": "/tv/Series One"}]},
                    {"ratingKey": "12", "title": "Series Two", "Location": [{"path": "/tv/Series Two"}]},
                    {"ratingKey": "13", "title": "Alone", "Location": [{"path": "/tv/Alone"}]}]

        async def seasons(self, section):
            return []

        async def collections(self, section):
            return [{"ratingKey": "900", "title": "Animated Saga"}]

        async def collection_members(self, rating_key):
            return [{"ratingKey": "11", "type": "show"},
                    {"ratingKey": "77", "type": "season", "grandparentRatingKey": "11"},
                    {"ratingKey": "12", "type": "episode", "grandparentRatingKey": "12"},
                    {"ratingKey": "13", "type": "show"}]

        async def show_locations(self, rating_keys):
            return {}

    cfg = {"libraries": [{"key": "1", "title": "TV", "type": "show", "enabled": True, "world": "hd"}]}
    warnings: list = []
    items = asyncio.run(scanner._plex_items(cfg, {"id": "hd", "name": "HD"}, FakePlex(), warnings))
    by_key = {i["rating_key"]: i for i in items}
    assert by_key["11"]["collections"] == [{"id": "1:900", "title": "Animated Saga"}]
    assert by_key["13"]["collections"] == [{"id": "1:900", "title": "Animated Saga"}]
    assert by_key["12"]["collections"] == []          # a collection made of seasons / episodes is not the collection of these series
    assert warnings == []


def test_show_collections_are_listed_and_searchable(store, monkeypatch):
    col = [{"id": "2:88", "title": "Animated Saga"}]
    shows = [_film(1, "Series One", 2001, col), _film(2, "Series Two", 2003, col, poster=False)]
    for s in shows:
        s.update(type="show", library_title="TV", seasons=[])
    monkeypatch.setitem(scanner.STATE, "items", shows)
    world = {"id": "hd", "name": "HD", "assets_path": "/nonexistent", "languages": ["xx", "en"]}
    monkeypatch.setattr(main, "_world", lambda w=None: world)
    monkeypatch.setattr(main, "_hidden_collections", lambda: frozenset())
    monkeypatch.setattr(main.config, "get", lambda: {"worlds": [world], "apis": {"tmdb": "k", "tvdb": "", "fanart": ""}, "assets": {"convert_to_jpg": False, "asset_folders": "", "mirror": False}})
    c = TestClient(main.app)
    over = c.get("/api/collections", params={"world": "hd"}).json()["collections"]
    assert over[0]["kind"] == "show" and over[0]["total"] == 2 and over[0]["with_poster"] == 1
    assert c.get("/api/collection", params={"id": "2:88"}).json()["kind"] == "show"
    assert c.get("/api/items", params={"world": "hd"}).json()["stats"]["counts"]["collections"] == 1
    hit = [o for o in c.get("/api/slots", params={"world": "hd", "q": "animated"}).json() if o.get("collection")]
    assert hit and hit[0]["collection_id"] == "2:88"

    # TMDb has no collection posters for shows: the search says "nothing" instead of looking up the shows as movies
    seen = {}

    async def fake_search(apis, titles, order=None, kind="movie"):
        seen["kind"] = kind
        return {"images": [], "providers": [], "languages": [], "errors": {}}
    monkeypatch.setattr(main.providers, "search_collection", fake_search)
    assert c.get("/api/collection-search", params={"id": "2:88"}).json()["images"] == [] and seen["kind"] == "show"

    async def no_collection(*a, **k):
        raise AssertionError("TMDb has no collection for shows")
    found = {}

    async def fake_find(key, ids, kind, title, year):
        found["kind"] = kind
        return "99"
    monkeypatch.setattr(main.providers, "tmdb_collection_id", no_collection)
    monkeypatch.setattr(main.providers, "tmdb_find_id", fake_find)
    assert c.get("/api/collection-tmdb-id", params={"id": "2:88"}).json() == {"id": None, "film": "99", "kind": "show"} and found["kind"] == "show"


def test_search_collection_for_shows_does_not_ask_tmdb(monkeypatch):
    async def boom(*a, **k):
        raise AssertionError("TMDb must not be asked for a show collection")
    monkeypatch.setattr(providers, "tmdb_find_id", boom)
    res = asyncio.run(providers.search_collection({"tmdb": "k"}, [{"ids": {"tmdb": "1"}, "title": "S", "year": 2000}], ["en"], "show"))
    assert res["images"] == [] and res["providers"][0]["state"] == "ok"


# ------------------------------------------------- collection posters (assets) ---
from app import collection_assets


def _png_big():
    b = io.BytesIO()
    Image.new("RGB", (40, 60), (10, 80, 40)).save(b, "PNG")
    return b.getvalue()


def test_collection_root_state_and_write(tmp_path, monkeypatch):
    base = tmp_path / "HD"
    (base / "Filme").mkdir(parents=True)
    (base / "Collections" / "Vaiana Filmreihe").mkdir(parents=True)
    world = {"id": "hd", "assets_path": str(base), "collections_dir": ""}
    assert collection_assets.root_for(world) == base / "Collections"                              # found by itself
    assert collection_assets.root_for({**world, "collections_dir": "Nope"}) is None
    assert collection_assets.root_for({**world, "collections_dir": str(base / "Collections")}) == base / "Collections"
    assert collection_assets.state(world, "vaiana filmreihe") == {"folder": True, "exists": False, "v": 0, "mtime": 0, "dir": "Vaiana Filmreihe", "file": None, "size": 0}   # case does not matter
    assert collection_assets.state({**world, "assets_path": str(tmp_path / "x")}, "A") is None
    monkeypatch.setattr(collection_assets.config, "get", lambda: {"assets": {"convert_to_jpg": False}})
    monkeypatch.setattr(collection_assets.trash, "_root", lambda: tmp_path / "trash")
    undo = {}
    path, why = collection_assets.write_poster(world, "The Vengeance Trilogy", _png_big(), False, undo)
    assert path is None and why == "folder"                                                          # not created without a yes
    path, why = collection_assets.write_poster(world, "Vaiana Filmreihe", _png_big(), False, undo)
    assert path == base / "Collections" / "Vaiana Filmreihe" / "poster.png" and path.is_file() and undo["gid"]
    again, _ = collection_assets.write_poster(world, "Vaiana Filmreihe", _png_big(), False, {})        # replaces, the old one goes to the trash
    assert again == path and collection_assets.state(world, "Vaiana Filmreihe")["exists"]
    made, _ = collection_assets.write_poster(world, "The Vengeance Trilogy", _png_big(), True, {})
    assert made == base / "Collections" / "The Vengeance Trilogy" / "poster.png"
    with pytest.raises(ValueError):
        collection_assets.write_poster(world, "///", _png_big(), True, {})
    evil, _ = collection_assets.write_poster(world, "../evil", _png_big(), True, {})              # never leaves the collections folder: illegal characters are left out
    assert evil.parent == base / "Collections" / "evil"
    odd, _ = collection_assets.write_poster(world, "Fast & Furious: Saga / 2", _png_big(), True, {})
    assert odd.parent == base / "Collections" / "Fast & Furious Saga 2"
    assert collection_assets.folder_of(base / "Collections", "Fast & Furious: Saga / 2") == odd.parent
    assert not collection_assets.valid_name("..") and not collection_assets.valid_name("/") and collection_assets.valid_name("Odyssey: Part 2")


def test_collection_poster_endpoints_and_orphans(tmp_path, monkeypatch):
    base = tmp_path / "HD"
    (base / "Collections" / "Odyssey Saga").mkdir(parents=True)
    col = [{"id": "1:77", "title": "Odyssey Saga"}]
    films = [_film(1, "Part One", 2001, col), _film(2, "Part Two", 2003, col)]
    monkeypatch.setitem(scanner.STATE, "items", films)
    world = {"id": "hd", "name": "HD", "assets_path": str(base), "collections_dir": "", "languages": ["xx", "en"]}
    monkeypatch.setattr(main, "_world", lambda w=None: world)
    monkeypatch.setattr(main.config, "get", lambda: {"worlds": [world], "apis": {"tmdb": "", "tvdb": "", "fanart": ""}, "assets": {"convert_to_jpg": False, "asset_folders": True}, "plex": {}})
    monkeypatch.setattr(collection_assets.trash, "_root", lambda: tmp_path / "trash")
    monkeypatch.setattr(main, "_hidden_collections", lambda: frozenset())
    c = TestClient(main.app)
    assert c.get("/api/collections-dir").json() == {"path": str(base / "Collections"), "set": False}
    assert c.get("/api/collection-poster", params={"id": "1:77"}).status_code == 404
    over = c.get("/api/collections").json()["collections"][0]
    assert over["poster"] == {"folder": True, "exists": False, "v": 0, "mtime": 0, "dir": "Odyssey Saga", "file": None, "size": 0}
    up = c.post("/api/collection-poster", params={"id": "1:77"}, files={"file": ("p.png", _png_big(), "image/png")})
    assert up.status_code == 200 and up.json()["poster"]["exists"]
    assert c.get("/api/collection-poster", params={"id": "1:77"}).status_code == 200
    assert c.get("/api/collection", params={"id": "1:77"}).json()["poster"]["exists"] is True
    # a folder is created only after a yes
    films2 = [_film(3, "A", 2001, [{"id": "2:5", "title": "New Saga"}]), _film(4, "B", 2002, [{"id": "2:5", "title": "New Saga"}])]
    monkeypatch.setitem(scanner.STATE, "items", films + films2)
    no = c.post("/api/collection-poster", params={"id": "2:5"}, files={"file": ("p.png", _png_big(), "image/png")})
    assert no.status_code == 409 and no.json()["needs_folder"] == "New Saga"
    yes = c.post("/api/collection-poster", params={"id": "2:5", "create": "true"}, files={"file": ("p.png", _png_big(), "image/png")})
    assert yes.status_code == 200 and (base / "Collections" / "New Saga" / "poster.png").is_file()
    # the folders of collections are never offered as orphans
    monkeypatch.setitem(scanner.STATE, "scanned_at", 1)
    monkeypatch.setitem(scanner.STATE, "error", None)
    monkeypatch.setitem(scanner.STATE, "failed", {})
    kometa.drop_indexes()
    found = main._orphans("hd")[1]
    assert [o["name"] for o in found] == []
    (base / "Filme" / "Lost (1999)").mkdir(parents=True)
    (base / "Filme" / "Lost (1999)" / "poster.jpg").write_bytes(b"x")
    kometa.drop_indexes()
    assert [o["name"] for o in main._orphans("hd")[1]] == ["Lost (1999)"]


def test_orphans_keep_folders_that_carry_a_provider_id(tmp_path, monkeypatch):
    base = tmp_path / "HD"
    folder = base / "Filme" / "Heat (1995) [tmdb-949]"
    folder.mkdir(parents=True)
    (folder / "poster.jpg").write_bytes(b"x")
    it = _film(1, "Heat", 1995, [])
    it["asset_folder"] = folder.name
    monkeypatch.setitem(scanner.STATE, "items", [it])
    monkeypatch.setitem(scanner.STATE, "scanned_at", 1)
    monkeypatch.setitem(scanner.STATE, "error", None)
    monkeypatch.setitem(scanner.STATE, "failed", {})
    world = {"id": "hd", "name": "HD", "assets_path": str(base), "collections_dir": ""}
    monkeypatch.setattr(main, "_world", lambda w=None: world)
    monkeypatch.setattr(main.config, "get", lambda: {"worlds": [world], "assets": {"asset_folders": True}, "apis": {}, "plex": {}})
    kometa.drop_indexes()
    assert main._orphans("hd")[1] == []


def test_import_recognises_collection_posters_and_applies_them(tmp_path, monkeypatch):
    base = tmp_path / "HD"
    (base / "Collections" / "Odyssey Saga").mkdir(parents=True)
    col = [{"id": "1:77", "title": "Odyssey Saga"}]
    films = [_film(1, "Part One", 2001, col), _film(2, "Part Two", 2003, col)]
    monkeypatch.setitem(scanner.STATE, "items", films)
    world = {"id": "hd", "name": "HD", "assets_path": str(base), "collections_dir": "", "languages": ["xx", "en"]}
    monkeypatch.setattr(main, "_world", lambda w=None: world)
    monkeypatch.setattr(main.config, "get", lambda: {"worlds": [world], "apis": {"tmdb": "", "tvdb": "", "fanart": ""}, "assets": {"convert_to_jpg": False, "asset_folders": True}, "plex": {}})
    monkeypatch.setattr(collection_assets.trash, "_root", lambda: tmp_path / "trash")
    monkeypatch.setattr(main, "_hidden_collections", lambda: frozenset())
    c = TestClient(main.app)
    png = _png_big()
    res = c.post("/api/import", files=[("files", ("Odyssey Saga Collection.png", png, "image/png")), ("files", ("odyssey saga.png", png, "image/png")),
                                       ("files", ("Something Else Collection.png", png, "image/png"))]).json()
    names = {e["name"]: e for e in res["entries"]}
    assert names["Odyssey Saga Collection.png"]["collection_id"] == "1:77" and names["odyssey saga.png"]["collection_id"] == "1:77"      # either spelling, any case
    assert "collection_id" not in names["Something Else Collection.png"] and names["Something Else Collection.png"]["collection"] is True          # unknown: the user decides
    assert res["collections"]["1:77"]["poster"] == {"folder": True, "exists": False, "v": 0, "mtime": 0, "dir": "Odyssey Saga", "file": None, "size": 0}
    # the autocomplete of the review dialog offers the collection
    hit = [o for o in c.get("/api/slots", params={"q": "odyssey"}).json() if o.get("collection")]
    assert hit and hit[0]["collection_id"] == "1:77" and hit[0]["slots"][0]["slot"] == "collection"
    # applied as the poster of the collection
    fid = names["Odyssey Saga Collection.png"]["id"]
    done = c.post(f"/api/import/{res['session']}/apply", json={"assignments": [{"file": fid, "collection_id": "1:77"}]}).json()
    assert done["failed"] == [] and done["done"][0]["slot"] == "collection" and (base / "Collections" / "Odyssey Saga" / "poster.png").is_file()
    # files dropped on a collection tile: only that collection's films are the titles to match
    drop = c.post("/api/import", data={"collection_id": "1:77"}, files=[("files", ("Part Two (2003).png", png, "image/png"))]).json()
    assert drop["entries"][0]["item_id"] == "hd-2"
    # delete and restore the collection poster
    gone = c.delete("/api/collection-poster", params={"id": "1:77"}).json()
    assert gone["ok"] and gone["poster"]["exists"] is False and gone["trash"]
    assert c.delete("/api/collection-poster", params={"id": "1:77"}).status_code == 404



def test_collection_poster_download_and_tmdb_number(tmp_path, monkeypatch):
    base = tmp_path / "HD"
    (base / "Collections" / "Odyssey Saga").mkdir(parents=True)
    col = [{"id": "1:77", "title": "Odyssey Saga"}]
    monkeypatch.setitem(scanner.STATE, "items", [_film(1, "Part One", 2001, col), _film(2, "Part Two", 2003, col)])
    world = {"id": "hd", "name": "HD", "assets_path": str(base), "collections_dir": "", "languages": ["xx", "en"]}
    monkeypatch.setattr(main, "_world", lambda w=None: world)
    monkeypatch.setattr(main.config, "get", lambda: {"worlds": [world], "apis": {"tmdb": "k", "tvdb": "", "fanart": ""}, "assets": {"convert_to_jpg": False, "asset_folders": "", "mirror": False}})
    monkeypatch.setattr(collection_assets.trash, "_root", lambda: tmp_path / "trash")
    c = TestClient(main.app)
    up = c.post("/api/collection-poster", params={"id": "1:77"}, files={"file": ("p.png", _png_big(), "image/png")}).json()
    assert up["poster"]["file"] == "poster.png" and up["poster"]["size"] > 0 and up["poster"]["dir"] == "Odyssey Saga"
    assert up["poster"]["v"] != up["poster"]["mtime"] and str(up["poster"]["v"]).isdigit() and len(str(up["poster"]["v"])) > 12      # nanoseconds: two saves in one second differ
    th = c.get("/api/collection-poster", params={"id": "1:77", "thumb": "true", "v": up["poster"]["v"]})
    assert th.status_code == 200 and "immutable" in th.headers["cache-control"]
    dl = c.get("/api/collection-poster", params={"id": "1:77", "download": "true"})
    assert dl.status_code == 200 and "Odyssey%20Saga%20-%20Collection.png" in dl.headers["content-disposition"]

    async def fake_cid(apis, movies):
        return "4242"

    async def fake_find(key, ids, kind, title, year):
        return "99"
    monkeypatch.setattr(main.providers, "tmdb_collection_id", fake_cid)
    monkeypatch.setattr(main.providers, "tmdb_find_id", fake_find)
    assert c.get("/api/collection-tmdb-id", params={"id": "1:77"}).json() == {"id": "4242", "film": "99", "kind": "movie"}


def test_plex_pictures_in_every_form(tmp_path, monkeypatch):
    """The pictures Plex lists come as paths, web addresses and internal references; each is tried until one loads, and the list says what it found."""
    from app import plex
    seen: list[str] = []

    class Fake(plex.Plex):
        def __init__(self):
            pass

        async def _fetch(self, path, **params):
            seen.append(params.get("url") or path)
            if (params.get("url") or path).endswith("bad"):
                raise plex.PlexError("HTTP 404")
            if path.startswith("/library/") or params.get("url"):
                return b"img"
            raise plex.PlexError("HTTP 404")
    f = Fake()
    assert asyncio.run(f.photo({"key": "/library/metadata/1/thumb/5"})) == b"img"
    assert asyncio.run(f.photo({"key": "https://image.tmdb.org/x.jpg", "thumb": "/library/metadata/1/thumb/6"}, preview=True)) == b"img"
    assert asyncio.run(f.photo({"key": "upload://posters/abc"})) == b"img"
    assert seen[-1] == "upload://posters/abc"                           # only Plex's own image proxy can read this form
    with pytest.raises(plex.PlexError):
        asyncio.run(f.photo({"key": "metadata://posters/bad"}))
    assert [main._plex_form({"key": k}) for k in ("/library/metadata/1/thumb/2", "https://a/b.jpg", "upload://x", "x")] == ["path", "url", "reference", "other"]
