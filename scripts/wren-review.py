"""Prepare local, disjoint reading batches from a Telegram Desktop channel export."""

import argparse
import hashlib
import json
import re
import runpy
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit


posts = runpy.run_path(str(Path(__file__).with_name("wren-posts.py")))


def fingerprint(key):
    encoded = json.dumps(key, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def read_year(export, year):
    groups = {}
    total = 0
    for msg in posts["messages"](export):
        if msg.get("from_id") != "channel1103087169":
            continue
        if msg["date"][:4] != str(year):
            continue
        total += 1
        key = posts["edition_key"](msg)
        if not key[0]:
            continue
        if key not in groups:
            links = [[e["text"], e.get("href", e["text"])] for e in msg.get("text_entities", [])
                     if e["type"] in ("text_link", "link")]
            groups[key] = {"text": key[0], "links": links, "editions": [], "fingerprint": fingerprint(key)}
        group = groups[key]
        group["editions"].append([msg["id"], msg["date"][:10]])
        if msg["id"] > group.get("id", 0):
            group.update(id=msg["id"], date=msg["date"][:10])
    return total, sorted(groups.values(), key=lambda row: row["id"])


def related_batches(rows, batches):
    """Keep obvious relatives together for reading. Each note still gets its own decision."""
    parent = list(range(len(rows)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    seen_map = {}
    seen_phrases = defaultdict(list)
    phrase_counts = []
    for i, row in enumerate(rows):
        words = re.findall(r"\w+", row["text"].casefold().replace("ё", "е"))
        phrases = set(zip(words, words[1:], words[2:], words[3:]))
        overlap = Counter(j for phrase in phrases for j in seen_phrases[phrase])
        for j, shared in overlap.items():
            union = len(phrases) + phrase_counts[j] - shared
            if shared >= 6 and shared / union >= 0.45:
                parent[root(j)] = root(i)
        for phrase in phrases:
            seen_phrases[phrase].append(i)
        phrase_counts.append(len(phrases))
        for _, link in row["links"]:
            url = urlsplit(link)
            if url.hostname == "maps.app.goo.gl" or (url.hostname == "goo.gl" and url.path.startswith("/maps/")):
                first = seen_map.setdefault((url.hostname, url.path), i)
                parent[root(first)] = root(i)

    groups = defaultdict(list)
    for i, row in enumerate(rows):
        groups[root(i)].append(row)
    parts = [[] for _ in range(batches)]
    sizes = [0] * batches
    weighted = [(sum(len(row["text"]) for row in group), group) for group in groups.values()]
    for weight, group in sorted(weighted, key=lambda item: -item[0]):
        index = sizes.index(min(sizes))
        parts[index].extend(group)
        sizes[index] += weight
    return parts


def prepare(rows, out, batches, group_related=False):
    if batches < 1:
        raise ValueError("At least one batch is required")
    out.mkdir(parents=True, exist_ok=True)
    inherited = [row for row in rows if "reviewedPost" in row]
    with (out / "already-reviewed.jsonl").open("w", encoding="utf-8", newline="\n") as dest:
        for row in inherited:
            dest.write(json.dumps({k: row[k] for k in ("id", "reviewedPost", "editions")}) + "\n")
    rows = [row for row in rows if "reviewedPost" not in row]
    parts = related_batches(rows, batches) if group_related else (
        rows[len(rows) * i // batches:len(rows) * (i + 1) // batches] for i in range(batches))
    for i, part in enumerate(parts):
        with (out / f"batch-{i+1}.jsonl").open("w", encoding="utf-8", newline="\n") as dest:
            for row in part:
                dest.write(json.dumps(row, ensure_ascii=False) + "\n")


def audit(rows, total, manifest):
    review = json.loads(manifest.read_text(encoding="utf-8"))
    expected = {p["id"] for p in rows}
    linked, skipped = set(review["linked"]), set(review["skipped"])
    unresolved = {p["post"] for p in review["unresolved"]}
    reviewed = linked | skipped | unresolved
    counts = total, sum(len(p["editions"]) for p in rows), len(rows)
    if counts != (review["messages"], review["withText"], review["notes"]) or expected != reviewed:
        raise ValueError(f"Coverage differs: missing {sorted(expected - reviewed)}, extra {sorted(reviewed - expected)}")
    if rows and max(row["date"] for row in rows) != review["through"]:
        raise ValueError("The review end date differs from the export")
    if review["fingerprints"] != {str(p["id"]): p["fingerprint"] for p in rows}:
        raise ValueError("Reviewed texts or embedded links differ from the export")
    if skipped & (linked | unresolved):
        raise ValueError("A skipped note also has a place or an unresolved mention")
    print(f"{len(reviewed)} notes reconciled with {manifest}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("year", type=int)
    parser.add_argument("out", type=Path, nargs="?", help="Local output directory for reading batches")
    parser.add_argument("--batches", type=int, default=3)
    parser.add_argument("--group-related", action="store_true", help="Assign similar notes and shared map links to the same reader")
    parser.add_argument("--audit", type=Path, metavar="MANIFEST", help="Verify the review against this export")
    parser.add_argument("--known", type=Path, nargs="+", metavar="MANIFEST",
                        help="Set aside exact editions of notes covered by these previous reviews")
    args = parser.parse_args()
    if not (args.out or args.audit or args.known):
        parser.error("provide a local output directory, --audit or --known")
    known = {}
    for path in args.known or []:
        prior = json.loads(path.read_text(encoding="utf-8"))
        known.update({digest: int(post) for post, digest in prior["fingerprints"].items()})
    total, rows = read_year(args.export, args.year)
    for row in rows:
        if row["fingerprint"] in known:
            row["reviewedPost"] = known[row["fingerprint"]]
    print(f"{total} messages, {sum(len(row['editions']) for row in rows)} with text, {len(rows)} distinct notes")
    if args.known:
        reuse = sum("reviewedPost" in row for row in rows)
        print(f"{reuse} previously reviewed notes, {len(rows) - reuse} notes to read")
    if args.out:
        prepare(rows, args.out, args.batches, args.group_related)
    if args.audit:
        audit(rows, total, args.audit)
