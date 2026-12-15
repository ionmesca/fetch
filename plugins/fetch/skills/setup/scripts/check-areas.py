#!/usr/bin/env python3
"""Check a Fetch record's areas and types: the seven tests of the update's area review, counted, never judged by eye.

    python3 check-areas.py <Settings as text> <rows as JSON> [--today YYYY-MM-DD]

<Settings as text> is a file holding the `Settings` page's yaml block as it is written (its `areas:` and `types:` lists).
<rows as JSON> is a file holding a list of To-dos rows, each an object with `Area`, `Area sticker`, `Status` and
`Done at` (as the query returns them; `date:Done at:start` is read too). Rows are counted when they are open
(`Status` is neither `Done` nor `Not mine`) or done in the 35 days up to --today (default: today).

Prints one line per test, `fires` with what it found or `quiet`, and last of all `review:` with the names of the
tests that fired, or `none`. Read the last line: on `none`, say nothing about areas.

  other        `Other` holds more than a fifth of the counted rows, and at least ten
  sticker      an area in Settings has no sticker, or one the page cannot draw (not in area-pictures.md)
  mixed        the rows of one area carry more than one sticker, or one that differs from Settings
  covers       an area in Settings has no `covers`
  type-like    an area without `keep: true` is named like a type: its whole name, or a word of it, is a type's name
               or a word of one (case and a final "s" aside; words under three letters and "and" are not compared)
  retire       an area in Settings other than `Other`, without `keep: true`, has no counted row
  type-covers  a type in Settings has no `covers`

The stickers the page can draw are always read from this skill's own references/area-pictures.md.
"""
import datetime, json, os, re, sys

PICTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "references", "area-pictures.md")
WINDOW = 35


def bare(sticker):
    """A sticker as it is compared: without the variation mark, which the same emoji may or may not carry."""
    return str(sticker or "").replace("\ufe0f", "").strip()


def drawable():
    with open(PICTURES, encoding="utf-8") as f:
        lines = [l for l in f if l.startswith("- ") and " · " in l]
    return {bare(e) for l in lines for e in l.rsplit(" · ", 1)[1].split()}


def block(text, key):
    """The list items under `key:` in the Settings text, each as its own text."""
    lines, items, inside = text.splitlines(), [], False
    for line in lines:
        if re.match(r"^\s*%s:\s*(#.*)?$" % re.escape(key), line):
            inside = True
        elif inside and re.match(r"^\s*-\s+", line):
            items.append(re.sub(r"^\s*-\s+", "", line).strip())
        elif inside and line.strip() and not line.lstrip().startswith("#"):
            break
    return items


def entry(item):
    """One item, `{ name: "…", sticker: "…", covers: "…", keep: true }` or a bare name, as a dictionary."""
    if re.match(r'^\{\s*"', item):
        return json.loads(item)
    if not item.startswith("{"):
        return {"name": item.split(" #")[0].strip().strip("\"'")}
    out = {k: v for k, v in re.findall(r"(\w+)\s*:\s*\"((?:[^\"\\]|\\.)*)\"", item)}
    out.update({k: v for k, v in re.findall(r"(\w+)\s*:\s*'([^']*)'", item) if k not in out})
    out["keep"] = bool(re.search(r"\bkeep\s*:\s*true\b", item))
    return out


def words(name):
    fold = lambda w: w[:-1] if len(w) > 3 and w.endswith("s") else w
    return {fold(w) for w in re.findall(r"[^\W_]+", str(name).lower()) if len(w) >= 3 and w != "and"}


def whole(name):
    return " ".join(sorted(words(name)))


def main():
    args, today, argv = [], datetime.date.today(), sys.argv[1:]
    while argv:
        a = argv.pop(0)
        if a == "--today" and argv:
            today = datetime.date.fromisoformat(argv.pop(0))
        elif a.startswith("--today="):
            today = datetime.date.fromisoformat(a.split("=", 1)[1])
        else:
            args.append(a)
    if len(args) != 2:
        sys.exit(__doc__)
    # the two files are written by the skill a moment before; one that is missing, cut short or not a list of
    # rows stops the check with a line the skill can show, not a traceback
    try:
        with open(args[0], encoding="utf-8") as f:
            settings = f.read()
        with open(args[1], encoding="utf-8") as f:
            rows = json.load(f)
    except (OSError, ValueError) as e:
        print(f"STOPPED: could not read the Settings text or the rows file ({e})")
        sys.exit(1)
    if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
        print("STOPPED: the rows file must hold a JSON list of rows")
        sys.exit(1)
    try:
        areas, types = [entry(i) for i in block(settings, "areas")], [entry(i) for i in block(settings, "types")]
    except ValueError as error:
        sys.exit("STOPPED: invalid Settings item: " + str(error))
    if any(not isinstance(item.get("name"), str) for item in areas + types):
        sys.exit("STOPPED: missing name in Settings")
    if not areas:
        print("STOPPED: no `areas:` list found in the Settings text")
        sys.exit(1)

    since = today - datetime.timedelta(days=WINDOW)

    def counted(r):
        status = str(r.get("Status") or "")
        if status == "Not mine":
            return False
        if status != "Done":
            return True
        done = str(r.get("Done at") or r.get("date:Done at:start") or "")[:10]
        try:
            return datetime.date.fromisoformat(done) >= since
        except ValueError:
            return False

    rows = [r for r in rows if counted(r)]
    by_area = {}
    for r in rows:
        by_area.setdefault(str(r.get("Area") or ""), []).append(bare(r.get("Area sticker")))
    can_draw, fired = drawable(), []

    def say(name, found):
        print("%s: %s" % (name, "fires (%s)" % found if found else "quiet"))
        if found:
            fired.append(name)

    other, total = len(by_area.get("Other", [])), len(rows)
    say("other", "%d of %d rows" % (other, total) if other * 5 > total and other >= 10 else "")
    say("sticker", ", ".join(a["name"] for a in areas if bare(a.get("sticker")) not in can_draw))
    mixed = []
    for a in areas:
        seen = [s for s in by_area.get(a["name"], [])]
        kinds = sorted(set(seen))
        if len(kinds) > 1 or (kinds and bare(a.get("sticker")) and kinds != [bare(a.get("sticker"))]):
            mixed.append("%s: %s" % (a["name"], ", ".join("%s ×%d" % (k or "none", seen.count(k)) for k in kinds)))
    say("mixed", "; ".join(mixed))
    say("covers", ", ".join(a["name"] for a in areas if not a.get("covers", "").strip()))
    type_words = set().union(*[words(t["name"]) for t in types]) if types else set()
    type_names = {whole(t["name"]) for t in types}
    like = [a["name"] for a in areas if not a.get("keep") and a["name"] != "Other"
            and (whole(a["name"]) in type_names or words(a["name"]) & type_words)]
    say("type-like", ", ".join(like))
    say("retire", ", ".join(a["name"] for a in areas if a["name"] != "Other" and not a.get("keep") and not by_area.get(a["name"])))
    say("type-covers", ", ".join(t["name"] for t in types if not t.get("covers", "").strip()))
    print("review: " + (", ".join(fired) if fired else "none"))


if __name__ == "__main__":
    main()
