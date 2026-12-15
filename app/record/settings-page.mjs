// THE SETTINGS PAGE. The person's choices live on a private child page of their Fetch hub in Notion, titled exactly
// `Settings`: one line for the person, then one `yaml` code block (CONTRACT: every top-level key on its own line with a
// JSON value; `areas`, `types` and `projects` hold one `  - {JSON object}` line per entry). Pure: the page's record
// client (index.mjs) fetches and writes, this module reads the block and says which line a change replaces.
//   childOf(hub, title)        the id of the hub's child page with that exact title, from the hub's fetched markdown
//   blockOf(text)              the yaml block of a fetched Settings page: { lines: [{ text, split }] }, or null
//   valuesOf(lines)            { values: { key: value }, areas: [{ ...entry, line }] }: what each line holds
//   keyLine(key, value)        a top-level line, `key: <JSON>`
//   entryLine(entry)           an entry line, `  - <JSON object>`
//   keyAt(lines, key)          the index of a key's own line: -1 missing, -2 written more than once
//   entryAt(lines, mine, name) the index of an area entry: the one whose line is among `mine`, else the one named
//   withLine(lines, at, line)  the lines with one line replaced (or, at -1, the line put first)
//   updateOf(lines, at, line)  the smallest safe update_content edit: { old_str, new_str }, or null when none is safe
// Inside a code block Notion gives the words back exactly, so a line is read as JSON with no unescaping; outside the
// block nothing is read.

const json = (v) => JSON.stringify(v).replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
export const keyLine = (key, value) => `${key}: ${json(value)}`;
export const entryLine = (entry) => `  - ${json(entry)}`;
const KEY = /^([A-Za-z_][A-Za-z0-9_]*):(?:[ \t]+(.*?))?[ \t]*$/, ENTRY = /^[ \t]+-[ \t]+(\{.*\})[ \t]*$/;
const parse = (s) => { try { return JSON.parse(s); } catch { return undefined; } };

/** The id (32 hex, lower case) of the hub's child page titled exactly `title`, from the hub's fetched markdown, where a
 * child page is `<page url="…">Title</page>` in its <content>. Null when there is none, or more than one (the page cannot tell which). */
export function childOf(hub, title) {
  const ids = [];
  // the hub's own words: a whole fetch has the hub's own <page> around them, which would take its first child in
  for (const m of contentOf(hub).matchAll(/<page\b[^>]*\burl="([^"]*)"[^>]*>([\s\S]*?)<\/page>/g)) {
    if (m[2].trim() !== title) continue;
    const id = /([0-9a-f]{32})(?![0-9a-f])/i.exec(m[1].replace(/-/g, ''))?.[1];
    if (id && !ids.includes(id.toLowerCase())) ids.push(id.toLowerCase());
  }
  return ids.length === 1 ? ids[0] : null;
}

/** The page's own words in a fetch's answer: between <content> and </content> when the answer has them, else all. */
const contentOf = (text) => /<content>\n?([\s\S]*?)\n?<\/content>/.exec(String(text || ''))?.[1] ?? String(text || '');

/** The yaml block of a fetched Settings page, as lines, or null when it has none. A block Notion holds as several
 * blocks in a row (code text it split into runs) is read as one: where a part does not start a new line of its own (a
 * key, an entry or nothing), it carries on the line before, which is then marked `split` (no edit can reach it whole). */
export function blockOf(text) {
  const rows = contentOf(text).split('\n'), blocks = [];
  for (let i = 0; i < rows.length; i++) {
    const open = /^[ \t]*(`{3,}|~{3,})[ \t]*([^`\s]*)[ \t]*$/.exec(rows[i]);
    if (!open) continue;
    const fence = open[1], body = [];
    let j = i + 1;
    for (; j < rows.length; j++) { const close = /^[ \t]*(`{3,}|~{3,})[ \t]*$/.exec(rows[j]); if (close && close[1][0] === fence[0] && close[1].length >= fence.length) break; body.push(rows[j]); }
    blocks.push({ lang: open[2].toLowerCase(), body, from: i, to: j });
    i = j;
  }
  const yaml = blocks.filter((b) => b.lang === 'yaml' || b.lang === 'yml');
  if (!yaml.length) return null;
  // the first yaml block, and those right after it with nothing but blank lines between
  const run = [yaml[0]];
  for (const b of yaml.slice(1)) { const prev = run[run.length - 1]; if (blocks.indexOf(b) === blocks.indexOf(prev) + 1 && rows.slice(prev.to + 1, b.from).every((r) => !r.trim())) run.push(b); else break; }
  const lines = [];
  for (const [n, b] of run.entries()) for (const [k, t] of b.body.entries()) {
    const last = lines[lines.length - 1];
    if (n > 0 && k === 0 && last && t.trim() && !KEY.test(t) && !ENTRY.test(t)) { last.text += t; last.split = true; continue; }
    lines.push({ text: t, split: false });
  }
  return { lines };
}

/** What the lines hold: each top-level key's value (undefined when it is not JSON), and the area entries, each with
 * its own line. */
export function valuesOf(lines) {
  const values = {}, areas = [];
  let list = null;
  for (const { text } of lines || []) {
    const k = KEY.exec(text);
    if (k) { list = null; if (k[1] in values) continue; if (k[2] == null || k[2] === '') { list = k[1]; values[k[1]] = []; } else values[k[1]] = parse(k[2]); continue; }
    const e = ENTRY.exec(text);
    if (e && list) { const v = parse(e[1]); if (v && typeof v === 'object' && !Array.isArray(v)) { values[list].push(v); if (list === 'areas') areas.push({ ...v, line: text }); } }
  }
  return { values, areas: areas.filter((a) => typeof a.name === 'string' && a.name.trim()) };
}

/** The index of `key`'s own line: -1 when the block does not have it, -2 when it is there more than once. */
export function keyAt(lines, key) {
  const at = (lines || []).flatMap((l, i) => (KEY.exec(l.text)?.[1] === key ? [i] : []));
  return at.length === 1 ? at[0] : at.length ? -2 : -1;
}
/** The index of an area entry under `areas:`: the one whose line is one of `mine` (lines the page knows it as), else
 * the one named `name`; -1 when none is, -2 when more than one is. */
export function entryAt(lines, mine, name) {
  const at = [], named = [];
  let inAreas = false;
  for (const [i, { text }] of (lines || []).entries()) {
    const k = KEY.exec(text);
    if (k) { inAreas = k[1] === 'areas' && !k[2]; continue; }
    if (!inAreas || !ENTRY.test(text)) continue;
    if (mine.has(text)) at.push(i);
    else if (parse(ENTRY.exec(text)[1])?.name === name) named.push(i);
  }
  const pick = at.length ? at : named;
  return pick.length === 1 ? pick[0] : pick.length ? -2 : -1;
}
/** The lines with the one at `at` replaced by `line`; at -1, `line` put first (a key the block did not have). */
export function withLine(lines, at, line) {
  if (at === -1) return [{ text: line, split: false }, ...lines];
  if (at < 0) return lines;
  return lines.map((l, i) => (i === at ? { text: line, split: false } : l));
}
/** The update_content edit that changes only the line at `at` (or, at -1, puts `line` before the block's first line):
 * the old line with the line breaks on both sides, so it can only match a whole line. Null when no edit is safe: the
 * line is split across Notion's blocks, the key is there twice, or an empty block gives nothing to stand on. */
export function updateOf(lines, at, line) {
  if (at === -1) { const first = lines[0]; return first && !first.split ? { old_str: `\n${first.text}\n`, new_str: `\n${line}\n${first.text}\n` } : null; }
  if (at < 0 || lines[at].split) return null;
  return { old_str: `\n${lines[at].text}\n`, new_str: `\n${line}\n` };
}
