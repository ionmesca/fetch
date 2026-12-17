#!/usr/bin/env python3
"""Check the Fetch app's files against the hashes released with this skill, before or after a publish.

    python3 check-files.py <folder holding the files> [<name> ...]
    python3 check-files.py --released <folder or list of hashes> [<name> ...]

Compares each named file in the folder (all four when none is named) with its SHA-256 in this skill's own list,
assets/fetch-page/SHA256SUMS. The list is always read from the skill, never from the folder being checked.
Prints one line per file ("same", "DIFFERENT", "MISSING" or "NOT LISTED"), and last of all either "ok", when every
file is the released one, or "STOPPED" with the reason. Read the last line.

With --released, says instead whether a page's own files are ones Fetch has released, now or before, from this
skill's assets/RELEASED. Give it the folder the files were read back to, or a text file of "<sha-256>  <name>" lines
from the page's file list. Last of all it prints "current", "older" (released files, none edited: replacing them
loses nothing of the owner's) or "unknown" (at least one file Fetch never released here: edited, or from another
edition). It only describes a page. Only the first form decides what may be published or may send.
"""
import hashlib, os, sys

FILES = ("app.css", "app.js", "kit-assets.js", "today-people.js")
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
SUMS = os.path.join(ASSETS, "fetch-page", "SHA256SUMS")
RELEASED = os.path.join(ASSETS, "RELEASED")


def stop(why):
    """The verdict is the last line of the ordinary output, so it is seen wherever the output is."""
    print("STOPPED: " + why)
    sys.exit(1)


def hashes(path):
    """The (hash, name, rest) of each line of a list of hashes."""
    for line in open(path, encoding="utf-8").read().split("\n"):
        parts = line.split()
        if len(parts) >= 2 and len(parts[0]) == 64:
            yield parts[0].lower(), parts[1].lstrip("*"), parts[2:]


def hash_of(path):
    """The file's SHA-256, or None when it is missing or only a link to one."""
    if not os.path.isfile(path) or os.path.islink(path):
        return None
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def describe(source, names):
    """Say whether a page's files are today's, an earlier release's, or neither."""
    try:
        now = {name: h for h, name, _ in hashes(SUMS)}
        before = {(h, name): rest[0] for h, name, rest in hashes(RELEASED)}
        listed = None if os.path.isdir(source) else {name: h for h, name, _ in hashes(source)}
    except (OSError, UnicodeDecodeError, IndexError):
        stop("a list of hashes cannot be read")
    verdict = "current"
    for name in names:
        h = hash_of(os.path.join(source, name)) if listed is None else listed.get(name)
        if h is None:
            stop(name + " is missing, so the page cannot be described")
        if h == now.get(name):
            print("current     " + name)
        elif (h, name) in before:
            print("Version " + before[h, name].ljust(4) + name)
            verdict = "older" if verdict == "current" else verdict
        else:
            print("unknown     " + name)
            verdict = "unknown"
    print(verdict)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    args = sys.argv[1:]
    released = args[0] == "--released"
    if released and len(args) < 2:
        sys.exit(__doc__)
    folder, names = args[released], args[released + 1:] or list(FILES)
    unknown = [n for n in names if n not in FILES]
    if unknown:
        stop("not one of the app's files: " + ", ".join(unknown))
    if released:
        return describe(folder, names)
    try:
        want = {name: h for h, name, _ in hashes(SUMS)}
    except OSError:
        stop("this skill has no list of hashes (assets/fetch-page/SHA256SUMS)")
    bad = []
    for name in names:
        if name not in want:
            bad.append(name); print("NOT LISTED  " + name); continue
        h = hash_of(os.path.join(folder, name))
        if h is None:
            bad.append(name); print("MISSING     " + name); continue
        same = h == want[name]
        print(("same        " if same else "DIFFERENT   ") + name)
        if not same:
            bad.append(name)
    if bad:
        stop(", ".join(bad) + (" is" if len(bad) == 1 else " are") + " not the released file" + ("" if len(bad) == 1 else "s") + ". Publish nothing from this folder.")
    print("ok")


if __name__ == "__main__":
    main()
