"""Review a Telegram Desktop channel export, sync histories and audit the public Budapest guide."""

import argparse
import json
import re
import runpy
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/budapest-food"
PUBLIC = ROOT / "site/budapest-food"
CATALOG = PUBLIC / "data/places.json"
CHANNEL = "channel1796127187"
WREN = runpy.run_path(str(Path(__file__).with_name("wren-review.py")))
KINDS = {"review", "mention", "news", "critical", "poll", "chain", "invited"}
CATEGORIES = {"restaurant", "brunch", "cafe", "bakery", "street", "bar", "market", "shop"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def archive(path):
    """Reuse the streaming reader and the exact text + embedded link fingerprint from Wren."""
    for msg in WREN["posts"]["messages"](path):
        if msg.get("from_id") != CHANNEL:
            raise ValueError(f"Unexpected channel in message {msg['id']}")
        key = WREN["posts"]["edition_key"](msg)
        links = [[e["text"], e.get("href", e["text"])] for e in msg.get("text_entities", [])
                 if e["type"] in ("text_link", "link")]
        yield {"id": msg["id"], "date": msg["date"][:10], "text": key[0], "links": links,
               "fingerprint": WREN["fingerprint"](key) if key[0] else None}


def prepare(path, batches):
    out = ROOT / ".cache/budapest-food"
    old = [read(f) for f in sorted(DATA.glob("review-*.json"))]
    prior = {p["id"]: p for year in old for p in year["posts"]}
    known = {p["fingerprint"]: p["id"] for p in prior.values()}
    groups, seen, drafts = {}, set(), {}
    for msg in archive(path):
        pid, day, digest = msg["id"], msg["date"], msg["fingerprint"]
        require(pid not in seen, f"Duplicate message {pid}")
        seen.add(pid)
        year = int(day[:4])
        draft = drafts.setdefault(year, dict(channel="foodbudapest", year=year, messages=0, first=day,
                                              through=day, withoutText=[], posts=[]))
        draft["messages"] += 1
        draft["through"] = day
        if not digest:
            draft["withoutText"].append([pid, day])
            continue
        # Decisions for identical releases can be transferred across years. Always keep the new date and ID.
        source = prior.get(pid, {})
        if source.get("fingerprint") != digest:
            source = prior.get(known.get(digest), {})
        draft["posts"].append(dict(source, id=pid, date=day, fingerprint=digest))
        group = groups.setdefault(digest, dict(msg, editions=[]))
        group["editions"].append([pid, day])
        if digest in known:
            group["reviewedPost"] = known[digest]
    if not groups:
        raise ValueError("No text messages")
    rows = sorted(groups.values(), key=lambda p: p["date"], reverse=True)
    WREN["prepare"](rows, out, batches, group_related=True)
    old_ids = prior.keys() | {pid for year in old for pid, _ in year["withoutText"]}
    changes = {"missing": sorted(old_ids - seen), "changed": [], "new": [], "reprints": []}
    for year, draft in drafts.items():
        write(out / f"review-{year}.json", draft)
        changes["changed"].extend(pid for pid, _ in draft["withoutText"] if pid in prior)
    for group in rows:
        for post, _ in group["editions"]:
            if post in prior:
                if prior[post]["fingerprint"] != group["fingerprint"]:
                    changes["changed"].append(post)
            elif "reviewedPost" in group or post != group["id"]:
                changes["reprints"].append([post, group.get("reviewedPost", group["id"])])
            else:
                changes["new"].append(post)
    write(out / "changes.json", changes)
    print({y: d["messages"] for y, d in drafts.items()}, {k: len(v) for k, v in changes.items()}, out)


def require(condition, label):
    if not condition:
        raise ValueError(label)


def url(s):
    parts = urlsplit(s)
    return parts.scheme in {"https", "http"} and bool(parts.hostname) and not re.search(r"\s", s)


def normalized(s):
    return re.sub(r"[\W_]", "", unicodedata.normalize("NFD", s.casefold()))


def audit(export=None, sync=False):
    catalog = read(CATALOG)
    excluded = read(DATA / "excluded.json")
    ids = {x["id"] for x in catalog}
    rejected = {x["id"] for x in excluded}
    require(ids and len(ids) == len(catalog) and len(rejected) == len(excluded) and not ids & rejected, "Place IDs")
    require({p.name for p in (PUBLIC / "data").iterdir()} == {"places.json"}, "Unexpected public data")
    require(not list(PUBLIC.rglob("result.json")), "Public export")
    archived, links, claims = {}, defaultdict(list), defaultdict(list)
    checked, editions = set(), {}
    for path in sorted(DATA.glob("review-*.json")):
        data = read(path)
        year = str(data["year"])
        require(path.stem == "review-" + year and data["channel"] == "foodbudapest", path)
        dates = []
        for pid, day in data["withoutText"]:
            require(pid not in archived, pid)
            archived[pid] = (day, None)
            dates.append(day)
        for post in data["posts"]:
            pid, day, digest = post["id"], post["date"], post["fingerprint"]
            require(pid not in archived and re.fullmatch("[0-9a-f]{64}", digest), pid)
            dates.append(day)
            archived[pid] = (day, digest)
            places, lost, issues = post.get("places", {}), post.get("excluded", []), post.get("issues", [])
            require(editions.setdefault(digest, (places, lost)) == (places, lost), f"Inconsistent reprint {pid}")
            require(bool(post.get("skip")) != bool(places or lost or issues), f"Invalid decision {pid}")
            require(all(name and reason for name, reason in issues), pid)
            require(set(places) <= ids and set(lost) <= rejected, f"Unknown places {pid}")
            for key, kind in places.items():
                require(kind in KINDS, (pid, kind))
                links[key].append((day, pid, kind, digest))
            for key in lost:
                claims[key].append(pid)
        require(len(dates) == data["messages"] and min(dates) == data["first"] and max(dates) == data["through"], path)
        require(all(str(date.fromisoformat(d).year) == year for d in dates), year)
    if export:
        seen = set()
        for row in archive(export):
            pid = row["id"]
            require(pid not in seen and archived.get(pid) == (row["date"], row["fingerprint"]), f"Changed post {pid}")
            seen.add(pid)
        require(seen == archived.keys(), f"Missing posts {sorted(archived.keys() - seen)}")
    for x in excluded:
        key = x["id"]
        require(x["status"] in {"closed", "pending"} and x["reason"] and x["name"], key)
        require(sorted(claims[key]) == x["posts"] and x["posts"], key)
        require(url(x["source"]) and date.fromisoformat(x["checkedAt"]), key)
    for x in catalog:
        key = x["id"]
        require(links[key] and x["category"] in CATEGORIES and x["note"].strip(), key)
        require(re.fullmatch(r"[a-z0-9-]+", key) and (not x.get("cid") or x["cid"].isdigit()), key)
        require(not x.get("googlePlaceId") or re.fullmatch(r"ChIJ[\w-]+", x["googlePlaceId"]), key)
        require(x.get("price") in {None, "budget"} and x.get("precision") in {None, "building"}, key)
        require(47.34 < x["lat"] < 47.62 and 18.91 < x["lon"] < 19.34, key)
        require(re.match(r"1\d{3} Budapest, .+", x["address"]) and
                1 <= int(x["address"][1:3]) == x["district"] <= 23, key)
        require(x["check"] and date.fromisoformat(x["checkedAt"]) and url(x["source"]) and url(x["geo"]), key)
        require(not x.get("website") or url(x["website"]), key)
        for value in [(normalized(x["name"]), normalized(x["address"])), (x["lat"], x["lon"]),
                      x.get("cid"), x.get("googlePlaceId")]:
            if value:
                require(value not in checked, f"Duplicate {key}: {value}")
                checked.add(value)
        history, first = [], {}
        for day, pid, kind, digest in sorted(links[key]):
            item = {"id": pid, "date": day, "kind": kind}
            if digest in first:
                item["reprintOf"] = first[digest]
            else:
                first[digest] = pid
            history.append(item)
        counts = Counter(p["kind"] for p in history if "reprintOf" not in p)
        require(sum(counts[t] for t in ("review", "invited", "mention", "poll", "chain")), f"No recommendation {key}")
        fields = dict(first=history[0]["date"], last=history[-1]["date"],
                      reviews=counts["review"] + counts["invited"], reprints=len(history) - len(first),
                      publications=history[::-1])
        if sync:
            x.update(fields)
        require(all(x.get(k) == v for k, v in fields.items()), f"Run sync for {key}")
    if sync:
        write(CATALOG, sorted(catalog, key=lambda x: (x["last"], x["publications"][0]["id"]), reverse=True))
    digests = [digest for _, digest in archived.values() if digest]
    print(f"Budapest: {len(archived)} messages, {len(digests)} texts, {len(digests) - len(set(digests))} reprints, "
          f"{len(ids)} on map, {len(rejected)} excluded")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("command", choices=["prepare", "check", "sync"])
    cli.add_argument("export", type=Path, nargs="?")
    cli.add_argument("--batches", type=int, default=3)
    args = cli.parse_args()
    if args.command == "prepare":
        if not args.export:
            cli.error("prepare needs a Telegram Desktop export")
        prepare(args.export, args.batches)
    else:
        audit(args.export, args.command == "sync")
