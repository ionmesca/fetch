#!/usr/bin/env python3
"""Merge the template changes of CHANGES.md into one person's task and guides. Never calls a connector.

    merge.py <folder with the person's texts> <decisions.json> <fresh output folder>

The folder holds task.md, and <guide key>.md for each guide the task already links. decisions.json is
    {"from": 8, "also": ["7-2"], "skip": ["10-4"], "text": {"10-14/2": "the approved wording"}}
where `from` is the copy's template version, `also` names older changes to take now, `skip` names refused ones and
`text` gives, for a change and the number of its pair, the text to put where the person's wording and the update meet.

Every run starts again from the person's texts, so a new decision never builds on a half-done merge. Nothing is
guessed. The output folder gets the merged texts and report.json, which holds
    conflicts  a change whose place or wording is in doubt, left out with all that needs it: the person's lines, the
               update's lines and, when the person only added whole sentences, a `blend` that keeps them
    missed     earlier changes this copy never got, to take with `also`
    yours      every line Fetch does not ship, to check against the new rules and to name to the person
    moved      the personal wording carried to a guide
The last line printed is "ok" when nothing is left to decide, or "DECIDE" with the number of conflicts. See merge.md.
"""
import difflib
import importlib.util
import io
import json
import re
import sys
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
SETUP = HERE.parents[1] / "setup"
sys.dont_write_bytecode = True


def script(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), SETUP / "scripts" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


move, pages = script("move-settings"), script("instructions-page")

FENCED = r"````\n(.*?)\n````"
PAIR = re.compile(r"^\*\*Before:\*\*\n" + FENCED + r"\n\*\*After:\*\*\n" + FENCED + "$", re.M | re.S)
# Two pairs on the old Settings block do not apply to every copy: 8-5 only with an impact block, 8-24 only without projects.
OPTIONAL = {("8-5", 1): ("impact:", False), ("8-24", 1): ("projects:", True)}


def stop(reason):
    sys.exit("STOPPED: " + reason)


def number(entry):
    return tuple(int(n) for n in entry.split("-"))


def changes(text):
    """Every entry of the history, oldest first."""
    found = []
    entry = r"^### (\d+-\d+) · (\w+) · ([^\n]*)\n(.*?)(?=^### \d+-\d+ ·|^## Version |\Z)"
    for m in re.finditer(entry, text, re.M | re.S):
        body, plain = m[4], re.sub(FENCED, "", m[4], flags=re.S)
        field = lambda name: next(iter(re.findall(r"^\*\*" + name + r":\*\* (.*)$", plain, re.M)), "")
        pairs = [(a.split("\n"), b.split("\n")) for a, b in PAIR.findall(body)]
        if len(pairs) != len(re.findall(r"^\*\*Before:\*\*$", plain, re.M)):
            stop("cannot read the pairs of " + m[1])
        found.append({"id": m[1], "kind": m[2], "title": m[3], "body": m[0], "guide": field("Guide").strip(),
                      "needs": re.findall(r"\d+-\d+", field("Needs")), "pairs": pairs})
    return sorted(found, key=lambda e: number(e["id"]))


# ---- one pair against one text

def needed(block, other):
    """Which lines of `block` have to match word for word: those the pair changes, else the lines around the place."""
    must = set()
    for tag, a, b, _, _ in difflib.SequenceMatcher(None, block, other, autojunk=False).get_opcodes():
        if tag != "equal":
            must.update(range(a, b) if a < b else (n for n in (a - 1, a) if 0 <= n < len(block)))
    return must


def places(lines, block, must):
    """Where `block` stands: as it is, else with the person's own words on lines the pair leaves alone."""
    spans = range(len(lines) - len(block) + 1)
    exact = [i for i in spans if lines[i:i + len(block)] == block]
    if exact:
        return exact
    found = []
    for i in spans:
        differ = [n for n, line in enumerate(block) if lines[i + n] != line]
        if any(n in must for n in differ):
            continue
        held = any(line and n not in must and n not in differ for n, line in enumerate(block))
        fixed = [n for n in must if block[n]]
        if held or fixed and min(fixed) < differ[0] and max(fixed) > differ[-1]:
            found.append(i)
    return found


def put(lines, start, before, after):
    """The pair's edits, with the person's words kept on every line it does not edit."""
    own, out = lines[start:start + len(before)], []
    for tag, a, b, x, y in difflib.SequenceMatcher(None, before, after, autojunk=False).get_opcodes():
        out += own[a:b] if tag == "equal" else after[x:y]
    return lines[:start] + out + lines[start + len(before):], own != before


def nearest(lines, before):
    """The person's version of a passage that no longer matches, or None when it cannot be told apart."""
    best, where = 0.6, None
    for size in {len(before), len(before) + 1, max(1, len(before) - 1)}:
        for i in range(len(lines) - size + 1):
            own = lines[i:i + size]
            if move.label(own[0]) != move.label(before[0]) and own[-1] != before[-1]:
                continue
            score = difflib.SequenceMatcher(None, "\n".join(before), "\n".join(own), autojunk=False).ratio()
            if score > best:
                best, where = score, (i, i + size)
    return where


def keep(old, mine, new):
    """`new` with the sentences the person had added to `old`, or None when they did anything else."""
    if new.startswith("| `"):  # a table row: the same for the one cell they added to
        cells = [line.strip("| ").split(" | ") for line in (old, mine, new)]
        if len({len(c) for c in cells}) != 1:
            return None
        row = [n if o == m else keep(o, m, n) for o, m, n in zip(*cells)]
        return None if None in row else "| " + " | ".join(row) + " |"
    extra = move.added(old, mine)
    return None if extra == mine else new + " " + re.sub(r"^\s*(?:-|\d+\.) \*\*.+?\*\* ", "", extra)


def blend(before, own, after):
    """The update's text with the person's added sentences, when that is all they did and each has one plain place."""
    if len(before) != len(own):
        return None
    text = list(after)
    for old, mine in zip(before, own):
        if old == mine:
            continue
        target = [i for i, line in enumerate(after) if move.label(line) == move.label(old)]
        if len(before) == len(after) == 1:
            target = [0]
        line = keep(old, mine, text[target[0]]) if len(target) == 1 else None
        if line is None:
            return None
        text[target[0]] = line
    return "\n".join(text)


def lines_of(path):
    """A saved text's lines, however its line ends and fences were saved."""
    text = path.read_bytes().decode("utf-8").replace("\r\n", "\n").removesuffix("\n")
    return re.sub(r"^(```\w*)[ \t]+$", r"\1", text, flags=re.M).split("\n")


# ---- moving passages into guides the copy does not have yet

def linked(task):
    """The guides the task holds a link for."""
    block = re.search(r"^```yaml\n(.*?)\n```$", task, re.M | re.S)
    return {key for _, key in pages.slots(block[1])} - {"settings"} if block else set()


def first_text(key, entry, entries):
    """A guide as its move shipped it. Later changes to it then apply in turn, like any other."""
    path = SETUP / "references" / "guides" / (key + ".md")
    text = path.read_bytes().decode("utf-8").removesuffix("\n").split("\n")
    for e in reversed(entries):
        if e["guide"] == key and number(e["id"]) > number(entry["id"]):
            for before, after in reversed(e["pairs"]):
                at = places(text, after, set(range(len(after))))
                if len(at) != 1:
                    stop("cannot rebuild the first text of the guide " + key)
                text[at[0]:at[0] + len(after)] = before
    return "\n".join(text)


def stage(task, entry, fresh, entries):
    """Carry the passages an entry moves, with the person's own wording, and give the task an empty link per guide."""
    guides = {key: first_text(key, entry, entries) for key in fresh}
    block = re.search(r"^```yaml\n(.*?)\n```$", task, re.M | re.S)
    if not block:
        stop("expected one task Settings block")
    page = None
    if "settings_page_url:" not in block[1]:
        data = move.parse(block[1])
        page = move.render(move.migrate(data))
        data["notion"]["settings_page_url"] = "<settings page URL>"
        data["notion"]["guides"] = {key: "<" + key + " page URL>" for key in fresh}
        yaml = move.render(data)
    else:
        rows = block[1].split("\n")
        guide_rows = [n for n, key in pages.slots(block[1]) if key != "settings"]
        if not guide_rows:
            stop("the task's Settings have no guides to add to")
        end = guide_rows[-1] + 1
        yaml = "\n".join(rows[:end] + ['    %s: "<%s page URL>"' % (k, k) for k in fresh] + rows[end:])
    return move.move_words(task[:block.start(1)] + yaml + task[block.end(1):], entry["body"], guides), guides, page


# ---- the whole merge

def chain(entry, by):
    """Everything a change needs, directly or not."""
    seen, todo = set(), [entry]
    while todo:
        for n in by[todo.pop()]["needs"]:
            if n not in seen:
                seen.add(n)
                todo.append(n)
    return seen


def merge(folder, decisions, history):
    entries = changes(history)
    by = {e["id"]: e for e in entries}
    start, also = decisions.get("from"), decisions.get("also", [])
    skip = [i for i in decisions.get("skip", []) if not i.startswith("page-at-")]  # a page release, not a change here
    approved = decisions.get("text", {})
    if type(start) is not int:
        stop('decisions.json needs the copy\'s template version under "from"')
    for i in [*also, *skip, *(key.split("/")[0] for key in approved)]:
        if i not in by:
            stop("no such change: " + i)
    texts = {p.stem: lines_of(p) for p in sorted(folder.glob("*.md"))}
    if "task" not in texts:
        stop("no task.md in " + str(folder))
    early = sorted(set(texts) - {"task"} - linked("\n".join(texts["task"])))
    if early:
        stop("the task has no link for %s yet: leave it out of the folder, this script writes it" % ", ".join(early))

    # An earlier change that never reached this copy: every line it rewrites still stands as it was. One that only adds
    # lines proves nothing, as a later change may have reworded what it added.
    missed = []
    for e in entries:
        edits = [b for b, a in e["pairs"] if not set(b) <= set(a)]
        if number(e["id"])[0] <= start and e["id"] not in [*also, *skip] and edits \
                and all(len(places(texts["task"], b, set(range(len(b))))) == 1 for b in edits):
            missed.append(e["id"])
    wanted = [e for e in entries if number(e["id"])[0] > start or e["id"] in also]
    taken, out, conflicts, moved, settings, used = {}, {i: "skipped" for i in skip}, [], {}, None, set()

    def overwritten(entry, name, after):
        """A change the copy already holds in the wording of a later one."""
        return any(set(after) & set(b) - {""} and len(places(texts[name], a, needed(a, b))) == 1
                   for e in wanted if number(e["id"]) > number(entry["id"]) and e["kind"] == entry["kind"]
                   for b, a in e["pairs"])

    for e in wanted:
        blocker = next((n for n in e["needs"] if n in out), None)
        if e["id"] in out or blocker:
            out.setdefault(e["id"], "needs " + str(blocker))
            continue
        if not e["pairs"]:
            taken[e["id"]] = "listed"
            continue
        trial, page, states, problems = dict(texts), None, [], []
        if e["kind"] == "move":
            keys = re.findall(r"^\*\*Moves:\*\* (.*)$", re.sub(FENCED, "", e["body"], flags=re.S), re.M)
            have = linked("\n".join(texts["task"]))
            fresh = [k for k in dict.fromkeys(" ".join(keys).split()) if k != "-" and k not in have]
            if fresh:
                said = io.StringIO()
                try:
                    with redirect_stdout(said):
                        task, guides, page = stage("\n".join(texts["task"]), e, fresh, entries)
                except SystemExit as why:
                    out[e["id"]] = "undecided"
                    conflicts.append({"id": e["id"], "title": e["title"], "why": str(why).removeprefix("STOPPED: ")})
                    continue
                if said.getvalue():
                    moved[e["id"]] = said.getvalue().strip().split("\n")
                trial.update({"task": task.split("\n")}, **{k: v.split("\n") for k, v in guides.items()})
        name = e["guide"] or "task"
        if name not in trial:
            stop(e["id"] + " changes the guide " + name + ", which this copy does not hold")
        for n, (before, after) in enumerate(e["pairs"], 1):
            lines, key = trial[name], "%s/%d" % (e["id"], n)
            here, there = places(lines, before, needed(before, after)), places(lines, after, needed(after, before))
            if len(here) == len(there) == 1 and len(before) > len(after) and here[0] <= there[0] < here[0] + len(before):
                there = []  # the lines to delete still stand around what stays
            if len(there) == 1 or not here and overwritten(e, name, after):
                states.append("already there")
                continue
            if len(here) == 1:
                trial[name], own = put(lines, here[0], before, after)
                states.append("kept their lines" if own else "clean")
                continue
            setting, present = OPTIONAL.get((e["id"], n), ("", None))
            if setting and any(line.startswith(setting) for line in lines) == present:
                states.append("does not apply")
                continue
            where = None if here else nearest(lines, before)
            own = lines[where[0]:where[1]] if where else None
            if own and " ".join(own).split() == " ".join(before).split():  # the same words, broken into lines differently
                trial[name] = lines[:where[0]] + after + lines[where[1]:]
                states.append("clean")
                continue
            if own and key in approved:
                trial[name] = lines[:where[0]] + approved[key].split("\n") + lines[where[1]:]
                states.append("approved wording")
                used.add(key)
                continue
            problems.append({"id": e["id"], "pair": n, "title": e["title"], "text": name,
                             "why": "stands more than once" if here else "the person changed it" if own else "not found",
                             "before": "\n".join(before), "after": "\n".join(after),
                             "theirs": "\n".join(own) if own else None, "blend": blend(before, own, after) if own else None})
        if problems:
            out[e["id"]] = "undecided"
            conflicts += problems
            continue
        texts, settings = trial, page or settings
        taken[e["id"]] = next((s for s in ("approved wording", "kept their lines", "clean") if s in states), states[0])
    if set(approved) - used:
        stop("no conflict left for the wording given for " + ", ".join(sorted(set(approved) - used)))
    for c in conflicts:
        c["skipping it also skips"] = [i for i in out if i != c["id"] and c["id"] in chain(i, by)]
    return texts, settings, {"taken": taken, "left out": out, "conflicts": conflicts, "moved": moved, "missed": missed}


def yours(texts, history):
    """Every line that is the person's own: in no text Fetch ships now, and in no change it ever made."""
    found = {}
    past = {line for e in changes(history) for pair in e["pairs"] for text in pair for line in text}
    for name, lines in texts.items():
        ref = SETUP / "references" / ("automation-work-template.md" if name == "task" else "guides/" + name + ".md")
        plain = lambda text: re.sub(r"^```yaml\n.*?\n```$", "", text, flags=re.M | re.S).split("\n")
        shipped = set(plain(ref.read_bytes().decode("utf-8"))) | past | {"## Your rule from the task"}
        own = [line for line in plain("\n".join(lines)) if line.strip() and line not in shipped]
        if own:
            found[name] = own
    return found


def main(folder, decisions, out):
    out = Path(out)
    history = (HERE.parent / "CHANGES.md").read_bytes().decode("utf-8")
    texts, settings, report = merge(Path(folder), json.loads(Path(decisions).read_text(encoding="utf-8")), history)
    report["yours"] = yours(texts, history)
    out.mkdir(mode=0o700)
    for name, lines in texts.items():
        (out / (name + ".md")).write_bytes(("\n".join(lines) + "\n").encode("utf-8"))
    if settings:
        (out / "settings.yaml").write_bytes((settings + "\n").encode("utf-8"))
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for i, state in report["taken"].items():
        print("%-6s %s" % (i, state))
    for i, why in report["left out"].items():
        print("%-6s left out, %s" % (i, why))
    for i in report["missed"]:
        print("%-6s MISSING from this copy: take it with \"also\", or say why not" % i)
    for c in report["conflicts"]:
        print("%-6s CONFLICT %s: %s" % (c["id"], "in pair %d" % c["pair"] if "pair" in c else "in the move", c["why"]))
    print("yours: %d lines, in report.json" % sum(map(len, report["yours"].values())))
    print("DECIDE %d" % len(report["conflicts"]) if report["conflicts"] else "ok")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    try:
        main(*sys.argv[1:])
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError) as error:
        stop(str(error))
