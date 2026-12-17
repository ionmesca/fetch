#!/usr/bin/env python3
"""Round-trip one Settings page or guide. Adapted from @bbinoy's Fetch PR #35.

    instructions-page.py plan <inventory.json>
    instructions-page.py split <text file> <page key> [--max <characters>]
    instructions-page.py join <fetched page file> <page key>
    instructions-page.py check <text file> <fetched page file> <page key>
    instructions-page.py link <inventory.json> <staging folder>
    instructions-page.py size <task file>

A page key is settings or a guide's key below. See references/instructions-page.md for the connector steps. Data to stdout, errors to stderr.
"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

TITLES = {"settings": "Settings", "replies": "Guide: Replies and nudges",
          "briefs": "Guide: Briefs", "decisions": "Guide: Decisions", "prep": "Guide: Meeting prep",
          "impact": "Guide: Impact and projects", "reading": "Guide: Reading", "drafts": "Guide: Drafts"}
VERSIONS = {"drafts": "13"}  # a guide ends with the version that shipped it, 11 for the first six
INTRO = "Change these on your Fetch page, or here. Fetch reads them at every run."
GUIDE = "Fetch reads this guide when needed. Keep this page private."
FENCE = re.compile(r"^([ \t]*)```(.*)$")


def stop(why):
    sys.exit("STOPPED: " + why)


def page_id(url):
    """Compare Notion's slugged URLs and plain or hyphenated IDs by ID only."""
    if url.startswith("https://"):
        parts = urlsplit(url)
        if parts.hostname not in ("app.notion.com", "www.notion.so", "notion.so"):
            stop("expected a Notion page link")
        url = parts.path.rstrip("/").rsplit("/", 1)[-1]
    elif not re.fullmatch(r"[a-fA-F0-9-]+", url):
        stop("expected a direct page ID or Notion URL")
    match = re.search(r"(?:^|-)([0-9a-f]{8}(?:-?[0-9a-f]{4}){3}-?[0-9a-f]{12})$", url, re.I)
    if not match:
        stop("missing or invalid page ID")
    return match[1].replace("-", "").lower()


def plan(inventory):
    hub = page_id(inventory["hub"])
    linked = inventory.get("linked", {})
    if "linked" in inventory and set(TITLES) - set(linked) - set(VERSIONS) or set(linked) - set(TITLES):
        stop("incomplete task links")  # only a guide that came later may still lack its link
    found = {}
    for page in inventory["children"]:
        title, url = page["title"], page["url"]
        if title not in TITLES.values():
            continue
        if not url.startswith("https://") or page_id(page["parent"]) != hub or page_id(url) == hub:
            stop(title + " is not a direct child of the verified hub")
        if title in found or page_id(url) in map(page_id, found.values()):
            stop("ambiguous child: " + title)
        found[title] = url
    links = {key: found[title] for key, title in TITLES.items() if title in found}
    if linked and any(k not in links or page_id(url) != page_id(links[k]) for k, url in linked.items()):
        stop("the task links do not match the hub's children")
    return {"links": links, "missing": [title for title in TITLES.values() if title not in found]}


def width(text):
    """Notion counts a text run's length in UTF-16 units."""
    return len(text.encode("utf-16-le")) // 2


def chunks(lines, limit):
    """Split at whole lines, never beside an empty line. Long indivisible runs need read-back."""
    blocks, cur = [], []
    for line in lines:
        if cur and line and cur[-1] and width("\n".join(cur + [line])) > limit:
            cut = next((k for k in range(len(cur) - 1, 0, -1) if cur[k] and cur[k - 1]), len(cur))
            blocks.append(cur[:cut])
            cur = cur[cut:]
        cur.append(line)
    blocks.append(cur)
    return blocks


def read(path):
    return Path(path).read_bytes().decode("utf-8").removesuffix("\n")


def marker(key):
    if key not in TITLES:
        stop("expected one of " + ", ".join(TITLES))
    return "End of guide, version " + VERSIONS.get(key, "11") + "."


def split(text, key, limit):
    lines = text.split("\n")
    if "\r" in text or not lines[0] or not lines[-1] or any(FENCE.match(l) for l in lines):
        stop("check for empty boundary lines, carriage returns or a nested fence")
    if key == "settings":
        body = INTRO + "\n\n```yaml\n" + text + "\n```"
    else:
        body = [GUIDE]
        for block in chunks(lines, limit):
            body.append("```markdown\n%s\n```" % "\n".join(block))
        body.append(marker(key))
        body = "\n\n".join(body)
    if join_text(body, key) != text:
        stop("the blocks would not read back as the same text")
    return body


def join_text(page, key):
    """Accept the connector's content wrapper, checking all text outside code blocks too."""
    lines = page.replace("\r\n", "\n").split("\n")
    if lines and lines[0].lstrip().startswith("<page "):
        start = next((n for n, line in enumerate(lines) if line.strip() == "<content>"), None)
        if start is None or [l.strip() for l in lines[-2:]] != ["</content>", "</page>"]:
            stop("incomplete fetch")
        lines = lines[start + 1:-2]
    settings = key == "settings"
    out, i, outside = [], 0, []
    while i < len(lines):
        m = FENCE.match(lines[i])
        if not m:
            if lines[i].strip():
                outside.append((len(out), lines[i].strip()))
            i += 1
            continue
        indent, lang = m.group(1), m.group(2).strip().lower()
        if lang not in (("yaml",) if settings else ("markdown", "md")) or settings and out:
            stop("unexpected code block")
        j = i + 1
        while j < len(lines) and not re.fullmatch(re.escape(indent) + r"```[ \t]*", lines[j]):
            j += 1
        if j == len(lines):
            stop("a code block on the page never closes (the read was cut short)")
        body = [l[len(indent):] if l.startswith(indent) else l for l in lines[i + 1:j]]
        if not body or not body[0] or not body[-1] or any(FENCE.match(l) for l in body):
            stop("empty or malformed block")
        out.extend(body)
        i = j + 1
    expected = [(0, INTRO if settings else GUIDE)]
    if not settings:
        expected.append((len(out), marker(key)))
    if not out or outside != expected:
        stop("check the opening line, blocks and final line for " + key)
    return "\n".join(out)


def check(want, got):
    if want != got:
        a, b = want.split("\n"), got.split("\n")
        n = next((k for k in range(min(len(a), len(b))) if a[k] != b[k]), min(len(a), len(b)))
        stop("the page differs at line %d" % (n + 1))


def slots(yaml):
    """The row of each page's link in the task's Settings. A guide counts only under `guides:`, where the run looks."""
    found, inside = [], False
    for n, row in enumerate(yaml.split("\n")):
        if not row.strip() or row.lstrip().startswith("#"):
            continue  # a blank line or the owner's note may stand anywhere
        if not row.startswith("    "):
            inside = row.startswith("  guides:")
        name = re.match(r"    (\w+):" if inside else r"  (settings)_page_url:", row)
        if name:
            found.append((n, name[1]))
    return found


def link(inventory, folder):
    """Emit the final task only when the page behind every link it holds reads back as staged."""
    pages = plan(inventory)["links"]
    task = (folder / "task.md").read_bytes().decode("utf-8")
    blocks = list(re.finditer(r"^```yaml\n(.*?)\n```$", task, re.M | re.S))
    if len(blocks) != 1:
        stop("expected one task Settings block")
    block = blocks[0]
    yaml = block[1]
    hubs = re.findall(r'^  hub_page_url: "([^"]+)"(?:\s+#.*)?$', yaml, re.M)
    if len(hubs) != 1 or page_id(hubs[0]) != page_id(inventory["hub"]):
        stop("the task names a different hub")
    rows, at = yaml.split("\n"), slots(yaml)
    for key, title in TITLES.items():
        places = [n for n, name in at if name == key]
        if not places and key in VERSIONS and "guides." + key not in task:
            continue  # a later guide this copy does not use
        field = re.fullmatch(r'( +\w+: )"([^"]+)"(\s+#.*)?', rows[places[0]]) if len(places) == 1 else None
        if not field:
            stop("expected one link slot for " + key)
        if key not in pages:
            stop("missing: " + title)
        if not field[2].startswith("<") and page_id(field[2]) != page_id(pages[key]):
            stop("the task already links another page for " + key)
        name = "settings.yaml" if key == "settings" else key + ".md"
        check(read(folder / name), join_text(read(folder / (key + ".fetch")), key))
        rows[places[0]] = field[1] + json.dumps(pages[key]) + (field[3] or "")
    sys.stdout.buffer.write((task[:block.start(1)] + "\n".join(rows) + task[block.end(1):]).encode("utf-8"))


def size(path):
    task = Path(path).read_bytes()
    task.decode("utf-8")
    print("%d bytes" % len(task))
    if not task.strip():
        stop("empty task")
    if len(task) > 60000:
        sections = re.split(rb"(?m)(?=^#{1,3} )", task)
        largest = max(sections, key=len)
        stop("over 60,000 bytes. Largest section starts on line %d (%d bytes)" %
             (task[:task.index(largest)].count(b"\n") + 1, len(largest)))


def main(args):
    if args[:1] == ["plan"] and len(args) == 2:
        print(json.dumps(plan(json.loads(read(args[1])))))
    elif args[:1] == ["link"] and len(args) == 3:
        link(json.loads(read(args[1])), Path(args[2]))
    elif args[:1] == ["size"] and len(args) == 2:
        size(args[1])
    elif args[:1] == ["split"] and (len(args) == 3 or len(args) == 5 and args[3] == "--max"):
        print(split(read(args[1]), args[2], int(args[4]) if len(args) == 5 else 1800))
    elif args[:1] == ["join"] and len(args) == 3:
        print(join_text(read(args[1]), args[2]))
    elif args[:1] == ["check"] and len(args) == 4:
        check(read(args[1]), join_text(read(args[2]), args[3]))
        print("ok")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        stop(str(error))
