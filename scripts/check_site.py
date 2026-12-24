#!/usr/bin/env python3
"""Dependency-free structural checks for the static site and graph data."""

from __future__ import annotations

import ast
import json
import re
import runpy
import sys
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"


class AssetParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.references: list[str] = []
        self.theme_pickers = 0
        self.theme_color = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if "theme-picker" in (values.get("class") or "").split():
            self.theme_pickers += 1
        if tag == "meta" and values.get("name") == "theme-color" and values.get("content"):
            self.theme_color = True
        attribute = "src" if tag in {"script", "img"} else "href" if tag in {"a", "link"} else None
        if attribute and values.get(attribute):
            self.references.append(values[attribute] or "")


def check_local_references() -> tuple[int, int]:
    html_files = sorted(SITE.rglob("*.html"))
    failures: list[str] = []
    reference_count = 0

    for html_file in html_files:
        parser = AssetParser()
        parser.feed(html_file.read_text(encoding="utf-8"))
        assets = {urlsplit(ref).path.rsplit("/", 1)[-1] for ref in parser.references}
        if not (parser.theme_color and parser.theme_pickers == 1 and {"theme.css", "theme.js"} <= assets):
            failures.append(f"{html_file.relative_to(ROOT)} -> missing shared theme or invalid picker count")
        for raw_reference in parser.references:
            parsed = urlsplit(raw_reference)
            if parsed.scheme or parsed.netloc or not parsed.path or parsed.path.startswith(("#", "data:")):
                continue
            reference_count += 1
            target = (html_file.parent / unquote(parsed.path)).resolve()
            if parsed.path.endswith("/"):
                target /= "index.html"
            if not target.exists():
                failures.append(f"{html_file.relative_to(ROOT)} -> {raw_reference}")

    if failures:
        raise AssertionError("Broken local references:\n  " + "\n  ".join(failures))
    return len(html_files), reference_count


def check_graph() -> tuple[int, int, int]:
    graph_path = SITE / "anagrams" / "data" / "graph.json"
    graph = json.loads(graph_path.read_text(encoding="utf-8"))
    nodes = graph.get("nodes")
    edges = graph.get("edges")
    if not isinstance(nodes, list) or not isinstance(edges, list):
        raise AssertionError("graph.json must contain node and edge arrays")

    words: set[str] = set()
    for index, node in enumerate(nodes):
        if not isinstance(node, dict) or not {"id", "label", "frequency", "words"} <= node.keys():
            raise AssertionError(f"Invalid node at index {index}")
        if not node["words"]:
            raise AssertionError(f"Node {index} has no words")
        for word_entry in node["words"]:
            if not isinstance(word_entry, list) or len(word_entry) != 2:
                raise AssertionError(f"Invalid word entry in node {index}")
            word = word_entry[0]
            if word in words:
                raise AssertionError(f"Duplicate dictionary word: {word}")
            words.add(word)

    allowed_types = {"add", "replace"}
    seen_edges: set[tuple[int, int]] = set()
    for edge_index, edge in enumerate(edges):
        if not isinstance(edge, list) or len(edge) != 3:
            raise AssertionError(f"Invalid edge at index {edge_index}")
        first, second, edge_type = edge
        if not isinstance(first, int) or not isinstance(second, int) or not (0 <= first < len(nodes)) or not (0 <= second < len(nodes)):
            raise AssertionError(f"Out-of-range edge at index {edge_index}")
        if first == second or edge_type not in allowed_types:
            raise AssertionError(f"Invalid edge semantics at index {edge_index}")
        key = (min(first, second), max(first, second))
        if key in seen_edges:
            raise AssertionError(f"Duplicate edge between {key[0]} and {key[1]}")
        seen_edges.add(key)

    return len(nodes), len(edges), len(words)


def main() -> int:
    required = [
        SITE / "index.html",
        SITE / "anagrams" / "index.html",
        SITE / "word-route" / "index.html",
        SITE / "word-grid" / "index.html",
        SITE / "word-grid" / "app.js",
        SITE / "word-grid" / "complexity.py",
        SITE / "word-grid" / "csp.py",
        SITE / "word-grid" / "grid_model.py",
        SITE / "word-grid" / "solver.py",
        SITE / "word-grid" / "subset_selection.py",
        SITE / "word-grid" / "styles.css",
        SITE / "word-grid" / "worker.js",
        SITE / "ladder-graph" / "index.html",
        SITE / "ladder-graph" / "app.js",
        SITE / "ladder-graph" / "gentle-layout.js",
        SITE / "ladder-graph" / "gentle-coordinates.json",
        SITE / "ladder-graph" / "styles.css",
        SITE / "ladder-graph" / "data" / "graph.json",
        SITE / "wren-japan" / "index.html",
        SITE / "wren-japan" / "data" / "coast.json",
        SITE / "budapest-food" / "index.html",
        SITE / "budapest-food" / "data" / "places.json",
        ROOT / ".github" / "workflows" / "pages.yml",
    ]
    missing = [str(path.relative_to(ROOT)) for path in required if not path.exists()]
    if missing:
        raise AssertionError("Missing required files: " + ", ".join(missing))

    html_count, reference_count = check_local_references()
    for python_file in sorted((SITE / "word-grid").glob("*.py")):
        ast.parse(python_file.read_text(encoding="utf-8"), filename=str(python_file))
    node_count, edge_count, word_count = check_graph()
    check_ladder_graph()
    check_wren_places()
    check_niseko()
    runpy.run_path(str(ROOT / "scripts/budapest-food.py"))["audit"]()
    print(f"OK: {html_count} HTML files, {reference_count} local references")
    print(f"OK: graph has {node_count} nodes, {edge_count} edges, {word_count} unique words")
    return 0


def check_niseko() -> None:
    directory = SITE / "niseko-food"
    places = json.loads((directory / "places.json").read_text(encoding="utf-8"))
    assert places and len({p["id"] for p in places}) == len(places), "Duplicate Niseko ID"
    assert "tozanken" in {p["id"] for p in places}, "Missing Niseko distance origin"
    rated = 0
    for p in places:
        assert re.fullmatch(r"[a-z0-9-]+", p["id"]), p["id"]
        lat, lon = p["point"]
        assert 42.836 < lat < 42.903 and 140.634 < lon < 140.724, p["id"]
        assert p["area"] in {"hill", "base", "town"}, p["id"]
        assert p["sector"] in {"hirafu", "village", "annupuri", "hanazono"}, p["id"]
        assert isinstance(p["ski"], bool) and p["approach"].strip(), p["id"]
        assert p["area"] != "hill" or p["ski"], p["id"]
        assert p["kind"] in {"meal", "cafe", "snack", "noodles"}, p["id"]
        assert p["meals"] and set(p["meals"]) <= {"breakfast", "lunch", "dinner"}, p["id"]
        assert isinstance(p["schedule"], list), p["id"]
        for slot in p["schedule"]:
            assert slot["meal"] in p["meals"], p["id"]
            start, end = slot["start"], slot["end"]
            assert all(re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d|24:00", t) for t in (start, end)), p["id"]
            assert start < end, p["id"]
            first, last = slot["from"], slot["until"]
            assert all(date.fromisoformat(d).isoformat() == d for d in (first, last)), p["id"]
            assert first <= last and set(slot.get("off", [])) <= set(range(7)), p["id"]
            for d in slot.get("skip", []):
                assert date.fromisoformat(d).isoformat() == d and first <= d <= last, p["id"]
        assert p["full"] in (1, 2, 3), p["id"]
        assert p["price"] is None or isinstance(p["price"], int) and p["price"] > 0, p["id"]
        assert p["estimate"] in {"", "old", "tax", "network", "service", "budget", "range"}, p["id"]
        menu = p["menu"]
        assert date.fromisoformat(menu["asOf"]).isoformat() == menu["asOf"], p["id"]
        assert menu["source"] in p["sources"] and len(menu["items"]) >= 2, p["id"]
        assert isinstance(menu["note"], str), p["id"]
        for dish, cost in menu["items"]:
            assert dish.strip() and (cost is None or isinstance(cost, int) and cost > 0), p["id"]
        assert all(p[k].strip() for k in ("name", "dish", "why", "hours", "access", "tip", "alt")), p["id"]
        assert p["sources"], p["id"]
        links = [p["photo"], *p["sources"].values()]
        rating = p["rating"]
        assert date.fromisoformat(rating["asOf"]).isoformat() == rating["asOf"], p["id"]
        assert ("value" in rating) != ("byMeal" in rating), p["id"]
        if "byMeal" in rating:
            assert rating["byMeal"].keys() == set(p["meals"]) and "dinner" in rating["byMeal"], p["id"]
            values = list(rating["byMeal"].values())
        else:
            values = [] if rating["value"] is None else [rating["value"]]
        if values:
            assert all(type(v) in (float, int) and 1 <= v <= 5 for v in values), p["id"]
            rated += 1
        if values or "url" in rating or "source" in rating:
            assert rating["source"].strip() and rating["url"], p["id"]
            links.append(rating["url"])
        booking = p["booking"]
        assert date.fromisoformat(booking["asOf"]).isoformat() == booking["asOf"], p["id"]
        assert booking["sources"] and set(booking["sources"]) <= p["sources"].keys(), p["id"]
        assert booking["note"].strip() and booking["byMeal"].keys() == set(p["meals"]), p["id"]
        policies = set(booking["byMeal"].values())
        assert policies <= {"walk", "either", "advised", "required", "check"}, p["id"]
        actions = booking.get("actions", {})
        if policies & {"either", "advised", "required"}:
            assert actions and booking["advice"].strip(), p["id"]
        for label, href in actions.items():
            assert label.strip(), p["id"]
            if href.startswith("https:"):
                assert href in p["sources"].values(), p["id"]
            else:
                assert re.fullmatch(r"tel:\+81\d{9,10}|mailto:[\w.+-]+@[\w.-]+\.\w+", href), p["id"]
        for snapshot in (menu, booking):
            if "archive" in snapshot:
                links.append(snapshot["archive"])
        for link in links:
            url = urlsplit(link)
            assert url.scheme == "https" and url.hostname, p["id"]
    geometry = json.loads((directory / "map.json").read_text(encoding="utf-8"))
    assert all(geometry[k] for k in ("pistes", "lifts", "streets", "streams", "buildings"))
    assert {"Ace Gondola", "King Gondola"} <= {name for name, *_ in geometry["lifts"]}
    lift_names = {name for name, *_ in geometry["lifts"]}
    assert all(p["station"] in lift_names for p in places if p["area"] == "hill")
    assert (directory / "relief.webp").is_file()
    print(f"OK: Niseko has {len(places)} places, {rated} rated, {len(geometry['lifts'])} lifts")


def check_wren_places() -> None:
    directory = SITE / "wren-japan"
    assert not list(directory.rglob("result.json")), "Telegram export must stay outside the site"
    places = json.loads((directory / "data" / "places.json").read_text(encoding="utf-8"))
    assert places, "Empty Wren Japan catalog"
    outlines = json.loads((directory / "data" / "areas.geojson").read_text(encoding="utf-8"))
    assert outlines["type"] == "FeatureCollection"
    area_keys = set()
    for feature in outlines["features"]:
        props = feature["properties"]
        key = props["city"], props["name"]
        assert feature["type"] == "Feature" and key not in area_keys, key
        area_keys.add(key)
        if "osm" in props:
            assert props["osm"] and all(ref.startswith(("way/", "relation/")) and ref.split("/")[-1].isdigit()
                                        for ref in props["osm"]), key
        geometry = feature["geometry"]
        assert geometry["type"] in {"Polygon", "MultiPolygon"}, key
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        assert polygons and all(polygons), key
        for polygon in polygons:
            for ring in polygon:
                assert len(set(map(tuple, ring))) >= 3 and ring[0] == ring[-1], key
                assert all(122 <= lon <= 154 and 20 <= lat <= 46 for lon, lat in ring), key
    assert area_keys == {(p["city"], p["name"]) for p in places if p["precision"] == "area"}
    seen = set()
    publications = {}
    for p in places:
        identity = p["city"], p["name"]
        assert all(identity) and identity not in seen and p["note"].strip(), identity
        seen.add(identity)
        assert isinstance(p["post"], int) and p["post"] > 0, identity
        assert date.fromisoformat(p["date"]).isoformat() == p["date"], identity
        if "earlierPost" in p or "earlierDate" in p:
            assert 0 < p["earlierPost"] < p["post"], identity
            assert date.fromisoformat(p["earlierDate"]) <= date.fromisoformat(p["date"]), identity
        if "postCount" in p:
            assert isinstance(p["postCount"], int) and p["postCount"] >= 2 and "earlierPost" in p, identity
        history = p.get("publications", [[p["post"], p["date"]]])
        assert [p["post"], p["date"]] in history, identity
        if "earlierPost" in p:
            assert [p["earlierPost"], p["earlierDate"]] in history and len(history) >= p["postCount"], identity
        assert history == sorted(history, key=lambda row: (row[1], row[0]), reverse=True), identity
        assert len({post for post, _ in history}) == len(history), identity
        for post, published in history:
            assert isinstance(post, int) and post > 0 and date.fromisoformat(published).isoformat() == published, identity
            assert publications.setdefault(post, published) == published, identity
        if any(key in p for key in ("review", "checkedAt", "reviewSource")):
            assert p["review"].strip() and date.fromisoformat(p["checkedAt"]).isoformat() == p["checkedAt"], identity
        assert p["category"] in {"food", "walk", "shop", "stay", "culture", "nature"}, identity
        assert p["precision"] in {"area", "point", "anchor", "pending"}, identity
        if p["precision"] == "pending":
            assert all(key not in p for key in ("lat", "lon", "geoSource")), identity
        else:
            assert 20 <= p["lat"] <= 46 and 122 <= p["lon"] <= 154 and p.get("reference"), identity
        for key in ("reference", "geoSource", "reviewSource"):
            if key in p:
                url = urlsplit(p[key])
                assert url.scheme == "https" and url.hostname, identity
    for path in (ROOT / "data" / "wren-japan").glob("review-*.json"):
        review = json.loads(path.read_text(encoding="utf-8"))
        linked, skipped = set(review["linked"]), set(review["skipped"])
        unresolved = {r["post"] for r in review["unresolved"] if r["reason"].strip()}
        assert len(linked) == len(review["linked"]) and len(skipped) == len(review["skipped"]), path
        assert len(unresolved) == len(review["unresolved"]) and not skipped & (linked | unresolved), path
        assert len(linked | skipped | unresolved) == review["notes"] <= review["withText"] <= review["messages"], path
        hashes = review["fingerprints"]
        assert {int(post) for post in hashes} == linked | skipped | unresolved, path
        assert len(set(hashes.values())) == len(hashes) and all(re.fullmatch(r"[a-f0-9]{64}", h) for h in hashes.values()), path
        assert date.fromisoformat(review["through"]).year == review["year"], path
        assert all(publications[post][:4] == str(review["year"]) and publications[post] <= review["through"]
                   for post in linked), path
        assert not publications.keys() & ((skipped | unresolved) - linked), path
    print(f"OK: Wren Japan catalog has {len(places)} attributed places and {len(area_keys)} area outlines")


def check_ladder_graph() -> None:
    folder = SITE / "ladder-graph" / "data"
    assert not (folder / "archive.json").exists(), "Raw ladder archive must not be published in site/"
    archive_path = ROOT / "data" / "ladder-graph" / "archive.json"
    graph = json.loads((folder / "graph.json").read_text(encoding="utf-8"))
    original_clues = None
    if archive_path.exists():
        archive = json.loads(archive_path.read_text(encoding="utf-8"))
        games = archive["games"]
        assert not archive["failures"], "Ladder export has failures"
        assert len({g["number"] for g in games}) == len(games) == len(archive["discovered"])
        assert {g["number"] for g in games} == set(archive["discovered"])
        original_clues = {(g["number"], t["index"]): t for g in games for t in g["transitions"]}
        for game in games:
            assert len(game["transitions"]) == game["expectedWords"] - 1
            assert len({t["index"] for t in game["transitions"]}) == len(game["transitions"])
            assert all(t["from"] and t["to"] and t["text"] for t in game["transitions"])
        assert graph["gameCount"] == len(games)
    nodes = graph["nodes"]
    assert len({n["id"] for n in nodes}) == len(nodes)
    seen_pairs, seen_clues, game_numbers = set(), set(), set()
    for edge in graph["edges"]:
        a, b = edge["a"], edge["b"]
        assert 0 <= a <= b < len(nodes) and (a, b) not in seen_pairs
        seen_pairs.add((a, b))
        assert edge["clues"]
        for clue in edge["clues"]:
            key = clue["game"], clue["index"]
            assert key not in seen_clues and clue["text"]
            if original_clues is not None:
                assert key in original_clues
                assert clue["text"] == original_clues[key]["text"]
            assert {nodes[a]["id"], nodes[b]["id"]} == {clue["from"], clue["to"]}
            seen_clues.add(key)
            game_numbers.add(clue["game"])
    if original_clues is not None:
        assert seen_clues == original_clues.keys()
    assert graph["gameCount"] == len(game_numbers) and graph["clueCount"] == len(seen_clues)
    paths = graph["longPaths"]
    assert {p["component"] for p in paths} == {n["component"] for n in nodes}
    assert len(paths) == graph["componentCount"]
    for path in paths:
        route = path["nodes"]
        assert route and len(route) == len(set(route)), "Long path repeats a word"
        assert all(0 <= i < len(nodes) and nodes[i]["component"] == path["component"] for i in route)
        assert all((min(a, b), max(a, b)) in seen_pairs for a, b in zip(route, route[1:]))
        size = sum(n["component"] == path["component"] for n in nodes)
        assert path["hamiltonian"] == (len(route) == size)
        assert isinstance(path["optimal"], bool) and (not path["hamiltonian"] or path["optimal"])
    source_check = "local archive verified" if original_clues is not None else "local archive unavailable; graph checked independently"
    print(f"OK: ladder graph has {len(game_numbers)} games, {len(seen_clues)} clues, {len(nodes)} words, {len(seen_pairs)} edges ({source_check})")


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (AssertionError, json.JSONDecodeError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
