from app import kometa


def test_slot_names():
    assert kometa.slot_basename(None) == "poster"
    assert kometa.slot_basename(3) == "Season03"
    assert kometa.slot_basename(0) == "Season00"


def test_asset_target_folders_and_flat(tmp_path):
    assert kometa.asset_target(tmp_path, "Show (2020)", 1, True, ".jpg") == tmp_path / "Show (2020)" / "Season01.jpg"
    assert kometa.asset_target(tmp_path, "Show (2020)", None, True, ".png") == tmp_path / "Show (2020)" / "poster.png"
    assert kometa.asset_target(tmp_path, "Show (2020)", 2, False, ".jpg") == tmp_path / "Show (2020)_Season02.jpg"
    assert kometa.asset_target(tmp_path, "Movie (1999)", None, False, ".jpg") == tmp_path / "Movie (1999).jpg"


def test_media_folder_name():
    assert kometa.media_folder_name("/data/movies/Heat (1995)/heat.mkv", True) == "Heat (1995)"
    assert kometa.media_folder_name("/data/tv/Show (2020)", False) == "Show (2020)"
    assert kometa.media_folder_name("D:\\tv\\Show (2020)", False) == "Show (2020)"
    assert kometa.media_folder_name("", False) == ""


def test_provider_id_suffix_helpers():
    assert kometa.split_id_suffix("Heat (1995) [tmdb-949]") == ("tmdb", "949")
    assert kometa.split_id_suffix("The Expanse (2015) {tvdb-280619}") == ("tvdb", "280619")
    assert kometa.split_id_suffix("Film [imdb-0113277]") == ("imdb", "tt0113277")
    assert kometa.split_id_suffix("Heat (1995)") is None
    assert kometa.split_id_suffix("Show [1080p]") is None
    # writing a suffix is opt-in: only the enabled option changes a name
    assert kometa.folder_with_id("Heat (1995)", {"tmdb": "949"}, "movie") == "Heat (1995)"
    assert kometa.folder_with_id("Heat (1995)", {"tmdb": "949"}, "movie", True) == "Heat (1995) [tmdb-949]"
    assert kometa.folder_with_id("Show (2015)", {"tmdb": "1", "tvdb": "280619"}, "show", True) == "Show (2015) [tvdb-280619]"
    assert kometa.folder_with_id("Heat (1995)", {"tmdb": 949, "imdb": "tt0113277"}, "movie", True) == "Heat (1995) [tmdb-949]"
    assert kometa.folder_with_id("Heat (1995)", {"imdb": "0113277"}, "movie", True) == "Heat (1995) [imdb-tt0113277]"
    assert kometa.folder_with_id("Show (2015) {tvdb-280619}", {"tvdb": "280619"}, "show", True) == "Show (2015) {tvdb-280619}"   # never twice
    assert kometa.folder_with_id("Heat (1995)", {}, "movie", True) == "Heat (1995)"


def test_index_resolves_exact_name_then_provider_id(tmp_path):
    (tmp_path / "Heat (1995)").mkdir()
    (tmp_path / "The Expanse (2015) {tvdb-280619}").mkdir()
    index = kometa.AssetIndex(tmp_path, True, 3)
    assert index.resolve("Heat (1995)", {"tmdb": "949"}) == "Heat (1995)"                 # exact media folder name wins
    assert index.resolve("The Expanse (2015)", {"tvdb": "280619"}) == "The Expanse (2015) {tvdb-280619}"
    assert index.resolve("Unknown (2020)", {"tmdb": "1"}) == ""
    assert index.resolve("", {"tmdb": "1"}) == ""


def test_index_learns_a_new_id_folder_without_a_rescan(tmp_path):
    index = kometa.AssetIndex(tmp_path, True, 3)
    target = kometa.asset_target(tmp_path, "Heat (1995) [tmdb-949]", None, True, ".jpg")
    target.parent.mkdir()
    target.write_bytes(b"x")
    assert index.resolve("Heat (1995)", {"tmdb": "949"}) == ""        # nothing indexed yet
    index.note_written("Heat (1995) [tmdb-949]", target)              # what write_assets does after saving
    assert index.resolve("Heat (1995)", {"tmdb": "949"}) == "Heat (1995) [tmdb-949]"
    assert index.slots("Heat (1995) [tmdb-949]")["poster"] == target


def test_find_dir_sees_a_folder_created_after_the_scan(tmp_path):
    (tmp_path / "Filme" / "Old (1999)").mkdir(parents=True)
    index = kometa.AssetIndex(tmp_path, True, 3)
    (tmp_path / "Filme" / "New (2020)").mkdir()                    # created outside p5assets since the scan
    assert index.find_dir("New (2020)") == tmp_path / "Filme" / "New (2020)"
    assert index.knows("New (2020)")
    assert index.find_dir("Nope (2021)") is None
    assert kometa.AssetIndex(tmp_path, False, 3).find_dir("Filme") is None


def test_index_reads_flat_id_stems(tmp_path):
    (tmp_path / "Heat (1995) [tmdb-949].jpg").write_bytes(b"x")
    index = kometa.AssetIndex(tmp_path, False, 3)
    assert index.resolve("Heat (1995)", {"tmdb": "949"}) == "Heat (1995) [tmdb-949]"
    assert index.slots("Heat (1995) [tmdb-949]")["poster"].name == "Heat (1995) [tmdb-949].jpg"


def test_seasons_are_not_capped(tmp_path):
    assert kometa.slot_allowed("show", set(), "season-51")
    assert kometa.slot_allowed("show", set(), "season-9999")
    assert not kometa.slot_allowed("movie", set(), "season-1")
    (tmp_path / "Show_Season51.jpg").write_bytes(b"x")
    index = kometa.AssetIndex(tmp_path, False, 3)
    assert index.slots("Show")["season-51"].name == "Show_Season51.jpg"


def test_guess_slot():
    assert kometa.guess_slot("Show - Season 2.jpg") == ("season", 2)
    assert kometa.guess_slot("Season01.jpg") == ("season", 1)
    assert kometa.guess_slot("Show - Specials.jpg") == ("season", 0)
    assert kometa.guess_slot("Show.jpg") == ("poster", None)
    assert kometa.guess_slot("Show S01E02.jpg")[0] == "ignore"


def test_guess_title():
    assert kometa.guess_title("Breaking Bad (2008) - Season 1.jpg") == ("Breaking Bad", 2008)
    assert kometa.guess_title("Breaking Bad (2008)/Season01.jpg") == ("Breaking Bad", 2008)
    assert kometa.guess_title("Heat (1995)/poster.jpg") == ("Heat", 1995)


def test_match_item():
    items = [{"title": "Heat", "year": 1995, "folder": "Heat (1995)"},
             {"title": "Heat", "year": 2013, "folder": "The Heat (2013)"}]
    assert kometa.match_item("Heat", 1995, items)["year"] == 1995
    assert kometa.match_item("Nothing Like It", 2000, items) is None


def test_letter_of():
    assert kometa.letter_of("Åre") == "A"
    assert kometa.letter_of("The Matrix") == "T"
    assert kometa.letter_of("1917") == "#"
    assert kometa.letter_of("") == "#"


def test_coming_soon():
    f = "Dune 3 (2026) {edition-Coming Soon}"
    assert kometa.is_coming_soon(f)
    assert not kometa.is_coming_soon("Dune 3 (2026)")
    assert kometa.coming_soon_mirrors(f, ["Dune 3 (2026)"]) == ["Dune 3 (2026)"]
    assert kometa.coming_soon_mirrors("Dune 3 (2026)", ["Dune 3 (2026)"]) == []


def test_match_item_with_index_gives_the_same_answers():
    items = [{"title": t, "year": 2000 + i, "folder": f"{t} ({2000 + i})"} for i, t in enumerate(
        ["Heat", "The Matrix", "Orbital Kitchen", "Neon Harbor", "Harbor Lights", "Glass Orchard", "Quiet Engine"])]
    idx = kometa.index_items(items)
    for title, year in (("Heat", 2000), ("Matrix", 2001), ("Orbital Kitchen", 2002), ("Neon Harbour", 2003), ("harbor lights", 2004),
                        ("Nothing Like It", 1999), ("Glas Orchard", 2005)):
        assert kometa.match_item(title, year, items, idx) == kometa.match_item(title, year, items)


def test_collection_posters_are_recognised():
    assert kometa.is_collection_name("Yellowstone Collection.png")
    assert kometa.is_collection_name("Filme/Die Reihe - Sammlung.jpg")
    assert kometa.is_collection_name("Dune Box Set.jpg") and kometa.is_collection_name("dune_boxset.jpg")
    assert not kometa.is_collection_name("Yellowstone (2018).png")
    assert not kometa.is_collection_name("Boxer (2020).jpg")
