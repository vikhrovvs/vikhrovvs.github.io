"""Explore Telegram Desktop's indented channel export one message at a time."""

import argparse
import json
import re
from collections import Counter, deque
from pathlib import Path
from tempfile import NamedTemporaryFile


def messages(path):
    with path.open(encoding="utf-8-sig") as src:
        for line in src:
            if line.strip() == '"messages": [':
                break
        else:
            raise ValueError("Missing Telegram messages array")
        # Match the outer object's indentation so a nested entity never ends a post.
        lines = []
        for line in src:
            if not lines:
                if line.strip() == "]":
                    return
                if line.strip() != "{":
                    raise ValueError("Unexpected message boundary")
                indent = line[:line.index("{")]
            lines.append(line)
            if line.rstrip() in (indent + "}", indent + "},"):
                message = json.loads("".join(lines).rstrip().removesuffix(","))
                lines.clear()
                if message.get("type") == "message":
                    yield message
        raise ValueError("Truncated messages array")


def body(message):
    text = message.get("text", "")
    if isinstance(text, list):
        return "".join(part if isinstance(part, str) else part["text"] for part in text)
    return text


def edition_key(message):
    text = " ".join(body(message).split())
    links = tuple(e["href"] for e in message.get("text_entities", []) if "href" in e)
    return text, links


def sync_posts(export, catalog):
    """Reconcile selected posts with exact editions in the same public channel."""
    rows = json.loads(catalog.read_text(encoding="utf-8"))
    requested = {row["post"] for row in rows}
    requested.update(post for row in rows for post, _ in row.get("publications", []))
    known = {}
    editions = {}
    for msg in messages(export):
        if msg["id"] in requested and msg.get("from_id") == "channel1103087169":
            key = edition_key(msg)
            known[msg["id"]] = (msg["date"][:10], key)
            editions[key] = []
    if requested != known.keys():
        raise ValueError(f"Missing Wren Japan posts: {sorted(requested - known.keys())}")
    for msg in messages(export):
        if msg.get("from_id") == "channel1103087169":
            group = editions.get(edition_key(msg))
            if group is not None:
                group.append((msg["date"][:10], msg["id"]))
    for row in rows:
        source_date, key = known[row["post"]]
        if source_date != row["date"]:
            raise ValueError(f"Source date mismatch for {row['name']}")
        group = editions[key]
        if "earlierPost" in row and (row["earlierDate"], row["earlierPost"]) not in group:
            raise ValueError(f"Earlier edition missing for {row['name']}")
        if len(group) < row.get("postCount", 1):
            raise ValueError(f"Export lacks previously counted editions for {row['name']}")
        row["date"], row["post"] = max(group)
        if len(group) > 1:
            row["earlierDate"], row["earlierPost"] = min(group)
            row["postCount"] = len(group)
        history = set(group)
        for post, date in row.get("publications", []):
            archived_date, other_key = known[post]
            if archived_date != date:
                raise ValueError(f"Publication date mismatch for {post}")
            history.update(editions[other_key])
        if len(history) > 1:
            row["publications"] = [[post, date] for date, post in sorted(history, reverse=True)]
    rows.sort(key=lambda row: (row["date"], row["post"]), reverse=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", newline="\n", dir=catalog.parent,
                            suffix=".tmp", delete=False) as output:
        json.dump(rows, output, ensure_ascii=False, indent=2)
        output.write("\n")
    Path(output.name).replace(catalog)
    print(f"{len(rows)} places, {sum('earlierPost' in row for row in rows)} with repeated posts")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("--since", default="")
    parser.add_argument("--until", default="9999-12-31", help="Inclusive end date, YYYY-MM-DD")
    parser.add_argument("--sync-posts", type=Path, metavar="PLACES", help="Update dates, IDs and repeat counts in a curated catalog")
    parser.add_argument("--match", default="")
    parser.add_argument("--id", type=int, nargs="+")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--chars", type=int, default=180)
    parser.add_argument("--links", action="store_true")
    args = parser.parse_args()
    if args.sync_posts:
        sync_posts(args.export, args.sync_posts)
        return
    pattern = re.compile(args.match, re.I)
    samples = deque(maxlen=args.limit)
    years = Counter()
    for msg in messages(args.export):
        date = msg["date"][:10]
        content = body(msg).strip()
        if not content or not args.since <= date <= args.until or (args.id and msg["id"] not in args.id):
            continue
        if not pattern.search(content):
            continue
        years[date[:4]] += 1
        line = f'{date} {msg["id"]}  ' + " ".join(content.split())[:args.chars]
        if args.links:
            line += "  " + " ".join(entity.get("href") or entity["text"] for entity in msg.get("text_entities", []) if entity["type"] in ("text_link", "link"))
        samples.append(line)
    print(dict(years))
    for line in reversed(samples):
        print(line)


if __name__ == "__main__":
    main()
