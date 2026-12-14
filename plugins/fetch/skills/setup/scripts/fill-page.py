#!/usr/bin/env python3
"""Fill one person's values into the Fetch page template, without reading the page into a chat.

    python3 fill-page.py <template.html> <out.html> '<json>'

<json> holds: personName, timezone, workingHours, hubPageUrl, todosDsId, preparedDsId, sessionsDsId,
eventsDsId, meetingsDsId, rollupDsId. Prints "ok" with the output's size, or the reason it stopped.
"""
import json, os, re, sys

SLOTS = {
    "personName": "__PERSON_NAME__", "timezone": "__TIMEZONE__", "workingHours": "__WORKING_HOURS__",
    "hubPageUrl": "__HUB_PAGE_URL__", "todosDsId": "__TODOS_DS_ID__", "preparedDsId": "__PREPARED_DS_ID__",
    "sessionsDsId": "__SESSIONS_DS_ID__", "eventsDsId": "__EVENTS_DS_ID__", "meetingsDsId": "__MEETINGS_DS_ID__",
    "rollupDsId": "__ROLLUP_DS_ID__",
}
START, END = "<!-- TODAY_CONFIG_START -->", "<!-- TODAY_CONFIG_END -->"


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    template, out = sys.argv[1], sys.argv[2]
    try:
        values = json.loads(sys.argv[3])
    except ValueError as e:
        sys.exit(f"stopped: the values are not JSON ({e})")
    if not isinstance(values, dict):
        sys.exit("stopped: the values must be a JSON object")
    missing = [k for k in SLOTS if not str(values.get(k, "")).strip()]
    if missing:
        sys.exit("stopped: no value for " + ", ".join(missing))
    page = open(template, encoding="utf-8").read()
    a, b = page.find(START), page.find(END)
    if a < 0 or b < a:
        sys.exit("stopped: the template has no config block")
    block = page[a:b]
    for key, slot in SLOTS.items():
        if slot not in block:
            sys.exit("stopped: the template has no slot " + slot)
        # the slot sits inside a JSON string in a script tag: escape for JSON, and keep "<" out of the markup
        block = block.replace(slot, json.dumps(str(values[key]), ensure_ascii=False)[1:-1].replace("<", "\\u003c"))
    left = re.findall(r"__[A-Z_]+__", block)
    if left:
        sys.exit("stopped: slots left open: " + ", ".join(left))
    body = re.search(r"<script[^>]*>(.*?)</script>", block, re.S)
    try:
        json.loads(body.group(1) if body else "")  # the block must still be JSON
    except ValueError as e:
        sys.exit(f"stopped: the filled block is not JSON any more ({e})")
    parent = os.path.dirname(out)
    if parent:
        os.makedirs(parent, exist_ok=True)
    open(out, "w", encoding="utf-8").write(page[:a] + block + page[b:])
    print("ok", out, len(page[:a] + block + page[b:]), "characters")


main()
