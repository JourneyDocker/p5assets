from app import providers


def test_parse_mediux_set_links():
    assert providers.parse_mediux_set("https://mediux.io/sets/24522") == (None, 24522)
    assert providers.parse_mediux_set("https://mediux.io/sets/7/?x=1") == (None, 7)
    assert providers.parse_mediux_set("https://api.mediux.io/show-set/8") == ("show", 8)
    assert providers.parse_mediux_set("https://api.mediux.io/movie-set/9/") == ("movie", 9)
    assert providers.parse_mediux_set("https://example.com/sets/1") is None
    assert providers.parse_mediux_set("https://mediux.io/shows/13") is None
    assert providers.parse_mediux_set("https://mediux.pro/sets/24522") is None              # the old domain is gone
    assert providers.parse_mediux_set("https://www.mediux.io/sets/24522") is None           # no www host either
    assert providers.parse_mediux_set("") is None


def test_movie_set_is_normalized():
    data = {"kind": "movieSet", "id": 46752, "title": "Set #46752", "creator": {"username": "JourneyOver"},
            "language": "en", "updatedAt": "2026-04-12T07:41:12.000Z",
            "movie": {"id": 13, "title": "Forrest Gump", "year": 1994,
                      "poster": {"id": "79250a3b-6780-478a-8abc-80977ad38af6", "extension": "png"}}}
    found = providers._mediux_normalize(data)
    assert found["kind"] == "movie" and found["title_id"] == 13 and found["title"] == "Forrest Gump"
    assert found["creator"] == "JourneyOver" and found["seasons"] == []
    assert found["poster"]["url"] == "https://img.mediux.io/assets/original/79250a3b-6780-478a-8abc-80977ad38af6.png"


def test_show_set_maps_seasons():
    def img(n):
        return {"id": f"00000000-0000-0000-0000-{n:012d}", "extension": "jpg"}

    data = {"kind": "showSet", "id": 1, "title": "Set", "show": {
        "id": 37854, "title": "One Piece", "year": 1999, "poster": img(1),
        "seasons": [{"seasonNumber": 1, "poster": img(2)}, {"seasonNumber": 0, "poster": img(3)},
                    {"seasonNumber": 2, "poster": None}]}}
    found = providers._mediux_normalize(data)
    assert [s["number"] for s in found["seasons"]] == [0, 1]          # sorted, without the empty season
    assert found["poster"]["preview"] == "https://img.mediux.io/assets/w300/00000000-0000-0000-0000-000000000001.avif"


def test_unknown_image_ids_and_extensions_are_dropped():
    assert providers._mediux_image({"id": "../../etc/passwd", "extension": "jpg"}) is None
    assert providers._mediux_image({"id": "79250a3b-6780-478a-8abc-80977ad38af6", "extension": "../js"}) is None
    assert providers._mediux_image({"id": "79250a3b-6780-478a-8abc-80977ad38af6", "extension": "PNG"})["ext"] == "png"
