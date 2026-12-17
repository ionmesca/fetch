#!/usr/bin/env python3
"""Stage the one-time move in private files. Never calls a connector.

    move-settings.py <working task> <move entry> <fresh output directory> [<original guides folder>]

Input is the task after earlier entries, before the move's pairs. Output is task.md
(with link slots), settings.yaml and the first six guide texts. See instructions-page.md.
"""
import difflib
import json
import re
import sys
from pathlib import Path

GUIDES = ("replies", "briefs", "decisions", "prep", "impact", "reading")
LISTS = ("areas", "types", "projects")


def stop(reason):
    sys.exit("STOPPED: " + reason)


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def unique(items):
    result = {}
    for key, value in items:
        if key in result:
            stop("duplicate key " + key)
        result[key] = value
    return result


# Only the subset shipped in the old templates. Reject unfamiliar YAML rather than guessing.
QUOTED = r'"(?:[^"\\]|\\.)*"'
TOKEN = re.compile(QUOTED + r"|(?:^|\s)#.*$|(?<=[{,])\s*(\w+)(?=\s*:)")


def scalar(text, number):
    def token(match):
        if match[1]:
            return encode(match[1])
        return match[0] if match[0].startswith('"') else ""

    value = TOKEN.sub(token, text).strip()
    try:
        return json.loads(value, object_pairs_hook=unique)
    except ValueError:
        if re.fullmatch(r"[A-Za-z][\w -]*", value) and value.lower() not in ("yes", "no", "on", "off"):
            return value  # older bare type
        stop("check the value on Settings line %d: %s" % (number, text))


def parse(text):
    lines = []
    for n, line in enumerate(text.split("\n"), 1):
        comment = re.search(r"#.*$", re.sub(QUOTED, lambda m: "_" * len(m[0]), line))
        if comment and (not comment.start() or line[comment.start() - 1].isspace()):
            print("Review comment line %d: %s" % (n, line.strip()))
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        indent = len(line) - len(line.lstrip(" "))
        if re.match(r"- \w+:", line.lstrip()):
            lines.append((n, indent, "-"))
            indent += 2
        lines.append((n, indent, line[indent:].strip()))

    def block(i, depth):
        items = []
        sequence = lines[i][2].split(" ")[0] == "-"
        while i < len(lines) and lines[i][1] == depth:
            n, _, raw = lines[i]
            key, sep, value = raw.partition(":")
            if sequence and (raw == "-" or raw.startswith("- ")):
                value = raw[1:]
            elif sequence or not sep or not re.fullmatch(r"\w+", key):
                stop("check Settings line %d: %s" % (n, raw))
            i += 1
            if value.strip() and not value.strip().startswith("#"):
                value = scalar(value.strip(), n)
            elif i < len(lines) and lines[i][1] > depth:
                value, i = block(i, lines[i][1])
            else:
                stop("no value for Settings line %d: %s" % (n, raw))
            items.append(value if sequence else (key, value))
        return (items if sequence else unique(items)), i

    result, end = block(0, 0)
    if end != len(lines):
        stop("check indentation on Settings line %d" % lines[end][0])
    return result


def require(key, value, valid):
    if not valid:
        stop("no safe conversion for %s = %s" % (key, encode(value)))
    return value


def migrate(data):
    person, slack = data["person"], data["sources"]["slack"]
    options = data.pop("options", {})
    page = {"role": person.pop("role", ""), "hours": person.pop("working_hours", "09:00-18:00"),
            "draft_length": "normal", "one_to_one_prep": True, "team_asks": "maybe"}

    def flag(name):
        value = options.pop(name, True)
        return require(name, value, type(value) is bool)

    page["draft_kinds"] = ["reply", "nudge", "brief", "decision", "prep"] if flag("prepare_drafts") else []
    page["log_finished"] = "everything" if flag("log_own_work") else "off"
    for key in ("nudge_after", "prep_lookahead"):
        days = options.pop(key + "_working_days", 2)
        page[key] = require(key, days, type(days) is int and 1 <= days <= 5)
    for key, default in [("open_todo_target", 0), ("first_run_lookback_hours", 48)]:
        value = options.pop(key, default)
        page[key] = require(key, value, type(value) is int and value >= (0 if default == 0 else 1))
    page["team_pulse_people"] = options.pop("team_pulse_people", [])
    for key in ("channels", "review_channels", "maybe_channels", "name_keywords", "user_groups", "key_people"):
        page["slack_channels" if key == "channels" else key] = slack.pop(key, [])
    for key, value in page.items():
        if key in ("hours", "role"):
            require(key, value, isinstance(value, str))
        elif key.endswith(("_people", "_channels")) or key in ("name_keywords", "user_groups"):
            require(key, value, isinstance(value, list) and all(isinstance(s, str) for s in value))
    require("hours", page["hours"], re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d", page["hours"]))
    tone, rules = options.pop("draft_tone", ""), options.pop("own_rules", [])
    require("draft_tone", tone, isinstance(tone, str))
    require("own_rules", rules, isinstance(rules, list) and all(isinstance(r, str) for r in rules))
    sentences = (["Write drafts in this tone: " + tone] if tone else []) + rules
    page["instructions"] = "\n".join(s if s.rstrip().endswith((".", "!", "?")) else s + "." for s in sentences)
    for key in LISTS:
        values = data.pop(key, [])
        require(key, values, isinstance(values, list))
        page[key] = []
        for item in values:
            if key == "types" and isinstance(item, str):
                item = {"name": item, "covers": ""}
            require(key, item, isinstance(item, dict) and isinstance(item.get("name"), str) and item["name"])
            page[key].append(item)
    for key, value in options.items():
        stop("unmapped options." + key + " = " + encode(value))
    for key in data.keys() - {"person", "notion", "sources", "setup"}:
        stop("unmapped " + key + " = " + encode(data[key]))
    for key in person.keys() - {"name", "timezone", "email", "slack_handle"}:
        stop("unmapped person." + key + " = " + encode(person[key]))
    return page


def render(values, indent=""):
    lines = []
    for key, value in values.items():
        prefix = indent + key + ":"
        if isinstance(value, dict) and value:
            lines.extend([prefix, render(value, indent + "  ")])
        elif key in LISTS and value:
            lines.append(prefix)
            lines.extend("  - " + encode(item) for item in value)
        else:
            lines.append(prefix + " " + encode(value))
    return "\n".join(lines)


def label(line):
    """Stable line starts in Markdown tables, named rules and list items."""
    heading = re.match(r"^(?:\| `[^`]+` \||\s*(?:-|\d+\.) \*\*.+?\*\*|\s*- [\w ]+:)", line)
    return heading[0] if heading else " ".join(line.split()[:6])


def locate(lines, old):
    """Align a single contiguous passage. Never choose between similar locations."""
    def anchors(line):
        name = label(line)
        return [i for i, own in enumerate(lines) if name and label(own) == name]

    def aligned(start):
        if start < 0 or start + len(old) > len(lines):
            return False
        for offset, line in enumerate(old):
            own = lines[start + offset]
            if line == own or (label(line) and label(line) == label(own)):
                continue
            if not (0 < offset < len(old) - 1 and old[offset-1] and old[offset+1]
                    and lines[start+offset-1] == old[offset-1] and lines[start+offset+1] == old[offset+1]):
                return False
        return True

    matches = [i for i in range(len(lines)) if aligned(i)]
    if len(matches) == 1:
        return matches[0], matches[0] + len(old)
    # Interior insertions or deletions are safe to propose only between unique, ordered anchors.
    # A first or last line the owner took out leaves a blank line at that edge, and is nowhere else.
    top, end = 0, len(old) - 1
    while top < end and old[top].strip() and not anchors(old[top]):
        top += 1
    while end > top and old[end].strip() and not anchors(old[end]):
        end -= 1
    first, last = anchors(old[top]), anchors(old[end])
    if len(first) == len(last) == 1 and ((top and lines[first[0]-1].strip()) or (end < len(old) - 1 and "".join(lines[last[0]+1:last[0]+2]).strip())):
        first = []
    if not matches and len(first) == len(last) == 1 and first[0] < last[0]:
        if not any(l.startswith("#") for l in lines[first[0]+1:last[0]]):
            return first[0], last[0] + 1
    stop("resolve the missing or ambiguous passage starting " + old[0][:80])


def added(original, own):
    """Just the owner's sentences when they only added whole ones to Fetch's passage, else all of it."""
    same = 0
    while same < min(len(original), len(own)) and original[same] == own[same]:
        same += 1
    rest = original[same:]
    if original and own.endswith(rest):
        before, extra = own[:same].rstrip(), own[same:len(own) - len(rest)].strip()
        if before.endswith((".", "!", "?")) and extra.endswith((".", "!", "?")):
            named = re.match(r"\s*(?:-|\d+\.) \*\*.+?\*\*", original)  # the rule or tool they are about
            return (named[0] + " " if named else "") + extra
    return own


def carry(guides, key, original, own, number):
    """Edit a verbatim passage in place, or stage the owner's wording for a reviewed blend."""
    guide = "\n" + guides[key] + "\n"
    if not own.strip():  # a line the owner took out stays out, when the guide holds it as it was
        if guide.count("\n" + original + "\n") != 1:
            stop("resolve a deletion in %s at line %d" % (key, number))
        guides[key] = guide.replace("\n" + original + "\n", "\n", 1)[1:-1]
        print("Left out of %s.md, as in this copy: %s" % (key, original))
        return
    needle = "\n" + original + "\n"
    if original and guide.count(needle) == 1:
        guides[key] = guide.replace(needle, "\n" + own + "\n", 1)[1:-1]
    else:
        guides[key] += "\n\n## Your rule from the task\n\n" + added(original, own)
    print("Review line %d → %s.md: %s" % (number, key, own))


def move_words(task, entry, guides):
    """Each Moves line assigns its Before block (or each line in it) to a guide."""
    lines = task.split("\n")
    template = Path(__file__).resolve().parents[1] / "references/automation-work-template.md"
    rules = lambda text: {m[1] for m in (re.match(r"\W*\d*\W*\*\*(.+?)\*\*", l) for l in text) if m}
    stays = rules(template.read_text(encoding="utf-8").split("\n"))
    replacements, destinations, claimed = {}, set(), set()
    pairs = re.findall(r"^\*\*Moves:\*\* ([^\n]+)\n\*\*Before:\*\*\n````\n(.*?)\n````$", entry, re.M | re.S)
    if len(pairs) != len(re.findall(r"^\*\*Moves:", entry, re.M)):
        stop("each Moves line must immediately precede a fenced Before")
    for targets, before in pairs:
        old = before.split("\n")
        keys = targets.split()
        if len(keys) == 1:
            keys *= len(old)
        if len(keys) != len(old) or set(keys) - set(guides) - {"-"}:
            stop("check Moves destinations for " + old[0][:80])
        destinations.update(keys)
        start, end = locate(lines, old)
        if claimed.intersection(range(start, end)):
            stop("overlapping Moves at line %d" % (start + 1))
        claimed.update(range(start, end))
        current = lines[start:end]
        diff = difflib.SequenceMatcher(None, old, current, autojunk=False)
        for tag, a, b, x, y in diff.get_opcodes():
            if tag == "equal":
                continue
            # A rule that Fetch keeps in the task, which the person moved in among these, never leaves with them.
            if stays & rules(current[x:y]) - rules(old):
                stop("a rule that stays in the task stands inside this passage, near line %d" % (start + x + 1))
            if b - a != y - x:
                # A row added to a table that moves whole stays in it, after the row it stands under.
                above = "\n" + old[a-1] + "\n"
                if 0 < a == b and all(l.startswith("|") for l in [old[a-1], *current[x:y]]) and above in guides.get(keys[a-1], ""):
                    guides[keys[a-1]] = guides[keys[a-1]].replace(above, above + "\n".join(current[x:y]) + "\n", 1)
                    print("Review line %d → %s.md: %s" % (start + x + 1, keys[a-1], "\n".join(current[x:y])))
                    replacements[start + x, start + y] = []
                    continue
                gone = [(k, l) for k, l in zip(keys[a:b], old[a:b]) if l.strip()]
                if x == y and gone and "-" not in {k for k, _ in gone}:
                    for key, line in gone:
                        carry(guides, key, line, "", start + x + 1)
                    replacements[start + x, start + y] = old[a:b]
                    continue
                # A line inserted exactly at a destination boundary needs a human decision.
                affected = set(keys[a:b] if a < b else keys[max(0, a-1):a+1])
                if len(affected) != 1 or "-" in affected or any(s.startswith("|") for s in old[a:b]):
                    stop("resolve the changed structure at line %d" % (start + x + 1))
                carry(guides, affected.pop(), "\n".join(old[a:b]), "\n".join(current[x:y]), start + x + 1)
                replacements[start + x, start + y] = old[a:b]
                continue
            for offset in range(b - a):
                key, original, own = keys[a + offset], old[a + offset], current[x + offset]
                if key == "-":
                    continue
                i = start + x + offset
                # A table that stays in the task gives the guide only what goes in the draft: the Text column.
                if original.startswith("| `") and "\n" + original + "\n" not in guides[key]:
                    cells, prior = own[2:-2].split(" | "), original[2:-2].split(" | ")
                    if not own.endswith(" |") or len(cells) != len(prior):
                        stop("resolve the changed table structure at line %d" % (i + 1))
                    at = 2 if len(prior) == 4 else len(prior) - 1
                    words, cells[at] = cells[at], prior[at]
                    if words == prior[at]:
                        continue
                    replacements[i, i+1] = ["| " + " | ".join(cells) + " |"]
                    carry(guides, key, "", label(original).strip("| `") + ": " + added(prior[at], words), i + 1)
                else:
                    replacements[i, i+1] = [original]
                    carry(guides, key, original, own, i + 1)
    if set(guides) - destinations:
        stop("missing Moves for " + ", ".join(sorted(set(guides) - destinations)))
    for (start, end), replacement in sorted(replacements.items(), reverse=True):
        lines[start:end] = replacement
    return "\n".join(lines)


def stage(task, entry, destination, guide_dir):
    matches = list(re.finditer(r"^```yaml\n(.*?)\n```$", task, re.M | re.S))
    if len(matches) != 1:
        stop("expected one task Settings block")
    block = matches[0]
    data = parse(block[1])
    if "settings_page_url" in data["notion"] or "guides" in data["notion"]:
        stop("already linked or partly linked: verify the existing pages, never migrate twice")
    page = migrate(data)
    data["notion"]["settings_page_url"] = "<settings page URL>"
    data["notion"]["guides"] = {key: "<" + key + " page URL>" for key in GUIDES}
    data["setup"]["template_version"] = "11"
    task = task[:block.start(1)] + render(data) + task[block.end(1):]
    guides = {k: (guide_dir / (k + ".md")).read_text(encoding="utf-8").removesuffix("\n")
              for k in data["notion"]["guides"]}
    task = move_words(task, entry, guides)
    destination.mkdir(mode=0o700)
    for name, text in {"task": task, **guides}.items():
        (destination / (name + ".md")).write_bytes((text if name == "task" else text + "\n").encode())
    (destination / "settings.yaml").write_bytes((render(page) + "\n").encode())
    print("Staged. Merge the move pairs and fill the verified links before measuring.")


if __name__ == "__main__":
    if len(sys.argv) not in (4, 5):
        sys.exit(__doc__)
    try:
        task_file, entry_file, folder = map(Path, sys.argv[1:4])
        stage(task_file.read_bytes().decode(), entry_file.read_bytes().decode(), folder,
              Path(sys.argv[4]) if len(sys.argv) == 5 else Path(__file__).resolve().parents[1] / "references/guides")
    except (OSError, KeyError, TypeError, IndexError, AttributeError, ValueError) as error:
        stop("check the input files and Settings: " + str(error))
