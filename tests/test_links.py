import pytest

from app import config, links


def _fresh(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    links.reset()


def test_links_are_kept_per_item(tmp_path, monkeypatch):
    _fresh(tmp_path, monkeypatch)
    assert links.get("hd-1") == []

    rows = links.add("hd-1", "", "https://theposterdb.com/set/123", "My set")
    assert rows[0]["provider"] == "ThePosterDB" and rows[0]["label"] == "My set"

    links.add("hd-1", "MediUX", "https://mediux.io/sets/9")
    assert [r["provider"] for r in links.get("hd-1")] == ["MediUX", "ThePosterDB"]

    links.add("hd-1", "MediUX", "https://mediux.io/sets/9")          # same address: moved to the front, not duplicated
    assert len(links.get("hd-1")) == 2
    assert links.get("hd-2") == []
    assert links.get("hd-1")[0]["url"].endswith("/sets/9")

    links.remove("hd-1", "https://mediux.io/sets/9")
    assert [r["provider"] for r in links.get("hd-1")] == ["ThePosterDB"]


def test_link_validation(tmp_path, monkeypatch):
    _fresh(tmp_path, monkeypatch)
    with pytest.raises(ValueError):
        links.add("x", "", "javascript:alert(1)")
    with pytest.raises(ValueError):
        links.add("x", "", "theposterdb.com/set/1")
    with pytest.raises(ValueError):
        links.add("x", "", "https://example.com/a b")
    assert links.add("x", "A" * 100, "http://example.com/x")[0]["provider"] == "A" * 40
    assert links.add("x", "", "https://mediux.io/sets/2")[0]["provider"] == "MediUX"


def test_links_survive_a_new_process(tmp_path, monkeypatch):
    _fresh(tmp_path, monkeypatch)
    links.add("hd-1", "MediUX", "https://mediux.io/sets/5", "One Piece")
    links.reset()                                                      # the cache is gone, the file is not
    assert links.get("hd-1")[0]["label"] == "One Piece"
