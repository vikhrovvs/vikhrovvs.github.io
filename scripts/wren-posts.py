"""Explore Telegram Desktop's indented channel export one message at a time."""

import argparse
import json
import re
from collections import Counter, deque
from pathlib import Path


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("--since", default="")
    parser.add_argument("--match", default="")
    parser.add_argument("--id", type=int, nargs="+")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--chars", type=int, default=180)
    parser.add_argument("--links", action="store_true")
    args = parser.parse_args()
    pattern = re.compile(args.match, re.I)
    samples = deque(maxlen=args.limit)
    years = Counter()
    for msg in messages(args.export):
        date = msg["date"][:10]
        content = body(msg).strip()
        if not content or date < args.since or (args.id and msg["id"] not in args.id):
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
