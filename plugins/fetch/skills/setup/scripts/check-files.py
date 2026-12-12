#!/usr/bin/env python3
"""Check the Fetch app's files against the hashes released with this skill, before or after a publish.

    python3 check-files.py <folder holding the files> [<name> ...]

Compares each named file in the folder (all four when none is named) with its SHA-256 in this skill's own list,
assets/fetch-page/SHA256SUMS. The list is always read from the skill, never from the folder being checked.
Prints one line per file ("same", "DIFFERENT", "MISSING" or "NOT LISTED"), and last of all either "ok", when every
file is the released one, or "STOPPED" with the reason. Read the last line.
"""
import hashlib, os, sys

FILES = ("app.css", "app.js", "kit-assets.js", "today-people.js")
SUMS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fetch-page", "SHA256SUMS")


def stop(why):
    """The verdict is the last line of the ordinary output, so it is seen wherever the output is."""
    print("STOPPED: " + why)
    sys.exit(1)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    folder, names = sys.argv[1], sys.argv[2:] or list(FILES)
    unknown = [n for n in names if n not in FILES]
    if unknown:
        stop("not one of the app's files: " + ", ".join(unknown))
    try:
        lines = open(SUMS, encoding="utf-8").read().split("\n")
    except OSError:
        stop("this skill has no list of hashes (assets/fetch-page/SHA256SUMS)")
    want = {}
    for line in lines:
        parts = line.split()
        if len(parts) == 2 and len(parts[0]) == 64:
            want[parts[1].lstrip("*")] = parts[0].lower()
    bad = []
    for name in names:
        path = os.path.join(folder, name)
        if name not in want:
            bad.append(name); print("NOT LISTED  " + name); continue
        if not os.path.isfile(path) or os.path.islink(path):
            bad.append(name); print("MISSING     " + name); continue
        h = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
        same = h.hexdigest() == want[name]
        print(("same        " if same else "DIFFERENT   ") + name)
        if not same:
            bad.append(name)
    if bad:
        stop(", ".join(bad) + (" is" if len(bad) == 1 else " are") + " not the released file" + ("" if len(bad) == 1 else "s") + ". Publish nothing from this folder.")
    print("ok")


if __name__ == "__main__":
    main()
