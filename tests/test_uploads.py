import io
import zipfile

import pytest

from app import config, kometa, trash, uploads


def _png():
    from PIL import Image
    b = io.BytesIO()
    Image.new("RGB", (20, 30), "red").save(b, "PNG")
    return b.getvalue()


def test_safe_rel_blocks_traversal():
    assert uploads.safe_rel("../../etc/passwd") == "etc/passwd"
    assert uploads.safe_rel("/abs/x.jpg") == "abs/x.jpg"
    assert uploads.safe_rel("a\\b\\c.jpg") == "a/b/c.jpg"


def test_zip_import_flattens_unsafe_names_and_skips_junk():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("../../evil/Show (2020)/poster.png", _png())
        zf.writestr("__MACOSX/x.png", _png())
        zf.writestr("readme.txt", "hi")
    sid = uploads.new_session()
    entries = uploads.stage_file(sid, "pack.zip", buf.getvalue())
    assert [e["name"] for e in entries] == ["evil/Show (2020)/poster.png"]
    assert entries[0]["title"] == "Show" and entries[0]["year"] == 2020
    uploads.drop_session(sid)


def test_write_assets_provider_id_suffix_is_opt_in(tmp_path, monkeypatch):
    base = tmp_path / "assets"
    base.mkdir()
    cfg = {"assets": {"asset_folders": True, "convert_to_jpg": False, "provider_ids": False, "ignore_specials": False}}
    monkeypatch.setattr(config, "get", lambda: cfg)
    monkeypatch.setattr(trash, "_root", lambda: tmp_path / "trash")
    kometa.drop_indexes()
    item = {"id": "hd-1", "world": "hd", "type": "movie", "title": "Heat", "year": 1995,
            "folder": "Heat (1995)", "assets_path": str(base), "search_depth": 3,
            "ids": {"tmdb": "949"}, "slots": {}, "mirror_folders": []}
    assert uploads.write_assets(item, ["poster"], _png())[0] == base / "Heat (1995)" / "poster.png"

    cfg["assets"]["provider_ids"] = True
    kometa.drop_indexes()
    dune = {**item, "id": "hd-2", "title": "Dune", "year": 2021, "folder": "Dune (2021)", "ids": {"tmdb": "438631"}}
    path = uploads.write_assets(dune, ["poster"], _png())[0]
    assert path == base / "Dune (2021) [tmdb-438631]" / "poster.png"
    # after a fresh scan the ID folder is found again instead of a second one being created
    kometa.drop_indexes()
    assert uploads.write_assets(dune, ["poster"], _png())[0] == path
    assert sorted(p.name for p in base.iterdir()) == ["Dune (2021) [tmdb-438631]", "Heat (1995)"]


def test_bad_zip_and_bad_session():
    sid = uploads.new_session()
    with pytest.raises(ValueError):
        uploads.stage_file(sid, "x.zip", b"nope")
    with pytest.raises(ValueError):
        uploads.staged_bytes("../x", "y")
