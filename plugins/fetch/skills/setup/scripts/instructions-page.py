#!/usr/bin/env python3
"""Write the automation's instructions to their Notion page, and read them back exactly.

    python3 instructions-page.py split <instructions file> <template version> [--max <characters>]
    python3 instructions-page.py join <fetched page file>
    python3 instructions-page.py check <instructions file> <fetched page file>

The instructions page holds the filled-in automation instructions as code blocks, so Notion keeps them as plain text:
  - a fenced block of the text (the Settings block) is one code block in its fence's language (`yaml`), holding the
    lines between the fences, with one empty line implied before and after it;
  - the rest is in `markdown` code blocks of whole lines, split only between two lines that are not empty, so no
    block starts or ends with an empty line; each block is at most --max characters (1800 by default, under Notion's
    2000 a text run) unless no such split falls inside that size, when the block runs on to the next one (the tool
    then splits the text run, and the read-back check proves it);
  - consecutive blocks of one language join with one line break between them;
  - after the last block the page ends with the line `End of Fetch instructions, version <N>.`; without it the page is
    not whole.
Text outside code blocks (the page's opening line, the end line) is not part of the instructions.

split  prints the page's body in Notion's markdown, to pass as the page's content.
join   prints the instructions read back from a `fetch` of the page saved to a file.
check  compares the instructions with the page read back, line endings and all (a final line break aside).
Every command's last line is "ok" or "STOPPED: <reason>" (split and join print theirs to standard error). Read it.
"""
import re, sys

MARKER = "End of Fetch instructions, version "
FENCE = re.compile(r"^([ \t]*)```(.*)$")


def stop(why):
    print("STOPPED: " + why, file=sys.stderr if sys.argv[1:2] != ["check"] else sys.stdout)
    sys.exit(1)


def width(text):
    """Notion counts a text run's length in UTF-16 units."""
    return len(text.encode("utf-16-le")) // 2


def pieces(text):
    """The text as (language, lines): `markdown` stretches, and each fenced block with its fence's language."""
    lines = text.split("\n")
    out, i, start = [], 0, 0
    while i < len(lines):
        m = FENCE.match(lines[i])
        if not m:
            i += 1
            continue
        lang = m.group(2).strip()
        if m.group(1) or not re.fullmatch(r"[a-z][a-z0-9+#-]*", lang) or lang == "markdown":
            stop("line %d opens a fenced block the page cannot hold (no language, or indented)" % (i + 1))
        end = next((j for j in range(i + 1, len(lines)) if lines[j].startswith("```")), None)
        if end is None or lines[end] != "```":
            stop("the fenced block at line %d has no closing ``` line of its own" % (i + 1))
        if i - start < 2 or lines[i - 1] != "" or end + 2 >= len(lines) or lines[end + 1] != "":
            stop("the fenced block at line %d needs one empty line before and after it, with text around" % (i + 1))
        out.append(("markdown", lines[start:i - 1]))
        out.append((lang, lines[i + 1:end]))
        i = start = end + 2
    out.append(("markdown", lines[start:]))
    return out


def chunks(lines, limit):
    """Whole lines, at most `limit` UTF-16 units a block where the text allows, split only between two non-empty lines."""
    if any(l.startswith("```") for l in lines):
        stop("a ``` line inside a block")
    if lines and (lines[0] == "" or lines[-1] == ""):
        stop("a stretch of the text starts or ends with an empty line")
    blocks, cur = [], []
    for line in lines:
        if cur and line and cur[-1] and width("\n".join(cur + [line])) > limit:
            cut = next((k for k in range(len(cur) - 1, 0, -1) if cur[k] and cur[k - 1]), len(cur))
            blocks.append(cur[:cut])
            cur = cur[cut:]
        cur.append(line)
    blocks.append(cur)
    return blocks


def split(path, version, limit):
    text = open(path, encoding="utf-8", newline="").read()
    if "\r" in text:
        stop("the instructions hold carriage returns")
    if not re.fullmatch(r"\d+", version):
        stop("the template version is a whole number")
    text = text.rstrip("\n")
    body = ["Instructions for the scheduled task `Fetch — Work Sync`, kept by /fetch:setup and /fetch:update. "
            "What is written here is what the automation does: change it through /fetch:setup, and keep this page private."]
    for lang, lines in pieces(text):
        for block in chunks(lines, limit):
            body.append("```%s\n%s\n```" % (lang, "\n".join(block)))
    body.append("%s%s." % (MARKER, version))
    back = join_text("\n\n".join(body))
    if back != text:
        stop("the blocks would not read back as the same text")
    print("\n\n".join(body))
    print("ok", file=sys.stderr)


def blocks_of(page):
    """Each code block of a fetched page, (language, content), in order, and the last line of text after them."""
    lines = page.replace("\r\n", "\n").split("\n")
    out, i, after = [], 0, []
    while i < len(lines):
        m = FENCE.match(lines[i])
        if not m:
            after.append(lines[i])
            i += 1
            continue
        indent, lang = m.group(1), m.group(2).strip().lower()
        j = i + 1
        while j < len(lines) and not re.fullmatch(re.escape(indent) + r"```[ \t]*", lines[j]):
            j += 1
        if j == len(lines):
            stop("a code block on the page never closes (the read was cut short)")
        body = [l[len(indent):] if l.startswith(indent) else l for l in lines[i + 1:j]]
        out.append((lang, "\n".join(body)))
        after = []
        i = j + 1
    words = [re.sub(r"<[^>]*>", "", l).strip() for l in after]
    return out, next((w for w in words if w.startswith(MARKER)), "")


def join_text(page):
    blocks, end = blocks_of(page)
    if not blocks or not re.fullmatch(re.escape(MARKER) + r"\d+\\?\.?", end):
        stop("the page has no line `%sN.` after its last code block" % MARKER)
    groups = []
    for lang, content in blocks:
        lang = "markdown" if lang in ("markdown", "md") else lang
        if groups and groups[-1][0] == lang:
            groups[-1][1].append(content)
        else:
            groups.append((lang, [content]))
    parts = []
    for lang, contents in groups:
        joined = "\n".join(contents)
        parts.append(joined if lang == "markdown" else "\n```%s\n%s\n```\n" % (lang, joined))
    return "\n".join(parts)


def main():
    args = sys.argv[1:]
    limit = 1800
    if "--max" in args:
        k = args.index("--max")
        limit = int(args[k + 1])
        del args[k:k + 2]
    if args[:1] == ["split"] and len(args) == 3:
        return split(args[1], args[2], limit)
    if args[:1] == ["join"] and len(args) == 2:
        sys.stdout.write(join_text(open(args[1], encoding="utf-8").read()) + "\n")
        print("ok", file=sys.stderr)
        return
    if args[:1] == ["check"] and len(args) == 3:
        want = open(args[1], encoding="utf-8", newline="").read().rstrip("\n")
        got = join_text(open(args[2], encoding="utf-8").read()).rstrip("\n")
        if want != got:
            a, b = want.split("\n"), got.split("\n")
            n = next((k for k in range(min(len(a), len(b))) if a[k] != b[k]), min(len(a), len(b)))
            stop("the page differs from the instructions at line %d" % (n + 1))
        print("ok")
        return
    sys.exit(__doc__)


if __name__ == "__main__":
    main()
