// SETTINGS. The owner's Settings block (automation-work-template.md, "## Settings") as the page reads and edits it on
// the hub. Pure: no Notion here (app/record/hub.mjs reads and writes the hub).
//   blockOf(md)              the YAML text under the hub's "Settings" heading, and where it sits, or null
//   parse(text)              the block read into a tree that remembers each value's line and columns; toPlain(tree)
//                            gives plain data. Reads the YAML subset Fetch writes: nested maps by indent, block lists
//                            ("- "), flow lists and maps ([…], { … }), quoted and plain scalars, comments
//   apply(text, op)          the block with one edit made → { text } (the same text when the block already holds
//                            it), or { moot: why, held } when the edit does not fit what the block holds: 'changed'
//                            (somebody else gave the field another value: `held`), 'gone' (the item is not there),
//                            'taken' (another item has that name), 'group' (no place for it), 'shape' (written in a way
//                            the page does not change) or 'unsafe' (the result would not read as this one edit)
//   holds(text, op)          the block already holds the edit
//   editsOf(md, old, new)    the edit as exact old → new text that occurs once in the page (notion-update-page's
//                            update_content): the changed lines whole, and the fewest lines around them that find
//                            their place
//   inverse(text, op)        the edit that puts back what `text` held (Undo), good only while the block holds `op`
// An edit changes only the lines it is about: every comment, blank line, key order and comment column stays.
// The edits (`op`):
//   { kind: 'set', path: ['options', 'prepare_drafts'], value, was }  one value; a key the block lacks is added, and
//       taken out again by `value: undefined`. `was`: the value the person saw (null: none). Where the block holds
//       neither it nor `value`, somebody else changed it, and theirs is kept
//   { kind: 'item', path: ['projects'], match: 'Name' | null, to: {…} | 'text' | null, patch: {…}, at }
//       one item of a list, found by its name (an object's `name`, or a string itself): added (match null), changed
//       (`patch`: these fields, the rest as the block holds them; or `to`: the whole item), or removed (to null).
//       `at`: where an added one goes (the end without it)

/* ---------- the block on the hub page ---------- */
const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([\w-]*)[^\n]*$/;
/** The Settings block in the hub's markdown: { text, start, end } (text = md.slice(start, end), between the fences),
 * or null. The block is the first fenced block after a heading that says Settings; else the first YAML block that
 * holds `person:` and `notion:`. */
export function blockOf(md) {
  const src = String(md ?? ''), lines = src.split('\n');
  const offs = []; let o = 0; for (const l of lines) { offs.push(o); o += l.length + 1; }
  const fenceFrom = (i) => {
    for (let j = i; j < lines.length; j++) {
      const m = FENCE.exec(lines[j]); if (!m) continue;
      for (let k = j + 1; k < lines.length; k++) if (new RegExp(`^ {0,3}${m[1][0]}{${m[1].length},}\\s*$`).test(lines[k])) return { lang: m[2].toLowerCase(), start: offs[j + 1], end: offs[k], at: j, close: k };
      return null;
    }
    return null;
  };
  const head = lines.findIndex((l) => /^#{1,6}\s+\**\s*Settings\s*\**\s*$/i.test(l.trim()));
  if (head >= 0) {
    const f = fenceFrom(head + 1);
    // the block belongs to the heading only when no other heading stands between them
    if (f && !lines.slice(head + 1, f.at).some((l) => /^#{1,6}\s/.test(l.trim()))) return { text: src.slice(f.start, f.end), start: f.start, end: f.end };
  }
  for (let i = 0, f; (f = fenceFrom(i)); i = f.close + 1) {
    const text = src.slice(f.start, f.end);
    if (/^person:/m.test(text) && /^notion:/m.test(text)) return { text, start: f.start, end: f.end };
  }
  return null;
}

/* ---------- reading ---------- */
/** A line split into its indent, its body (no comment, no trailing space) and where its comment starts. A quote opens a
 * string only where a value starts (after `: `, `- `, `[`, `{` or `,`), so an apostrophe in plain words is a letter. */
function scan(line) {
  let indent = 0; while (line[indent] === ' ') indent++;
  let q = null, comment = -1;
  for (let j = indent; j < line.length; j++) {
    const c = line[j];
    if (q) {
      if (q === '"' && c === '\\') { j++; continue; }
      if (c === q) { if (q === "'" && line[j + 1] === "'") { j++; continue; } q = null; }
      continue;
    }
    if ((c === '"' || c === "'") && /(^|[:\-[{,])$/.test(line.slice(indent, j).trimEnd())) { q = c; continue; }
    if (c === '#' && (j === indent || /\s/.test(line[j - 1]))) { comment = j; break; }
  }
  const body = line.slice(indent, comment < 0 ? line.length : comment).trimEnd();
  return { indent, body, comment };
}
const bad = (why, line) => Object.assign(new Error(`Settings: ${why}${line == null ? '' : ` (line ${line + 1})`}`), { code: 'settings_unreadable' });
const plainOf = (s) => { const t = s.trim(); if (/^(true|false)$/i.test(t)) return /^t/i.test(t); if (/^(null|~|)$/.test(t)) return null; if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t); return t; };
const ESC = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', '/': '/', 0: '\0', b: '\b', f: '\f', ' ': ' ' };
/** One value inside a line, from `i`: { value, end }. `flow`: inside [ ] or { }, where , ] } end a plain scalar. */
function value(s, i, flow, at) {
  while (s[i] === ' ') i++;
  const c = s[i];
  if (c === '"') {
    let out = '', j = i + 1;
    for (; j < s.length && s[j] !== '"'; j++) {
      if (s[j] !== '\\') { out += s[j]; continue; }
      const e = s[++j];
      if (e === 'u' || e === 'x') { const n = e === 'u' ? 4 : 2; out += String.fromCharCode(parseInt(s.slice(j + 1, j + 1 + n), 16)); j += n; } else out += ESC[e] ?? e;
    }
    if (s[j] !== '"') throw bad('a quote is not closed', at);
    return { value: out, end: j + 1 };
  }
  if (c === "'") {
    let out = '', j = i + 1;
    for (; j < s.length; j++) { if (s[j] === "'") { if (s[j + 1] === "'") { out += "'"; j++; continue; } break; } out += s[j]; }
    if (s[j] !== "'") throw bad('a quote is not closed', at);
    return { value: out, end: j + 1 };
  }
  if (c === '[') {
    const out = []; let j = i + 1;
    for (;;) {
      while (s[j] === ' ') j++;
      if (s[j] === ']') return { value: out, end: j + 1 };
      if (j >= s.length) throw bad('a list is not closed', at);
      const v = value(s, j, true, at); out.push(v.value); j = v.end;
      while (s[j] === ' ') j++;
      if (s[j] === ',') j++; else if (s[j] !== ']') throw bad('a list is not closed', at);
    }
  }
  if (c === '{') {
    const out = {}; let j = i + 1;
    for (;;) {
      while (s[j] === ' ') j++;
      if (s[j] === '}') return { value: out, end: j + 1 };
      const k = /^([^:,{}[\]"']+?)\s*:\s/.exec(s.slice(j)) || /^"([^"]*)"\s*:\s/.exec(s.slice(j));
      if (!k) throw bad('a map is not closed', at);
      const v = value(s, j + k[0].length, true, at); out[k[1].trim()] = v.value; j = v.end;
      while (s[j] === ' ') j++;
      if (s[j] === ',') j++; else if (s[j] !== '}') throw bad('a map is not closed', at);
    }
  }
  let j = i;
  if (flow) while (j < s.length && !',]}'.includes(s[j])) j++; else j = s.length;
  return { value: plainOf(s.slice(i, j)), end: flow ? j : s.length };
}
const isDash = (L) => L.body === '-' || L.body.startsWith('- ');
/** The block as a tree. A map: { t: 'map', entries: [{ key, line, node }] }; a value written on its line (a scalar,
 * a flow list or map): { t: 'val', value, line, from, to }, from and to its columns; a block list: { t: 'list', line
 * (its key's), indent, items: [{ line, node }] }. A key with nothing under it is a null value. */
export function parse(text) {
  const raw = String(text ?? '').replace(/\r\n?/g, '\n').split('\n'), L = raw.map(scan);
  const content = (i) => { while (i < L.length && !L[i].body) i++; return i; };
  function inline(i, col) {
    const v = value(raw[i].slice(0, L[i].indent + L[i].body.length), col, false, i);
    if (v.end < L[i].indent + L[i].body.length && raw[i].slice(v.end, L[i].indent + L[i].body.length).trim()) throw bad('text after a value', i);
    return { t: 'val', value: v.value, line: i, from: col, to: L[i].indent + L[i].body.length };
  }
  function map(start, indent, first = null) {
    const entries = []; let i = start;
    for (;;) {
      i = content(i); if (i >= L.length) break;
      const l = i === start && first ? first : L[i];
      if (l.indent < indent || (l.indent === indent && isDash(l) && !(i === start && first))) break;
      if (l.indent > indent) throw bad('an indent does not line up', i);
      const k = /^("[^"]*"|[^:#"'][^:]*?)\s*:(?=\s|$)/.exec(l.body);
      if (!k) throw bad('a line is neither a key nor a list item', i);
      const key = k[1].replace(/^"|"$/g, ''), col = l.indent + k[0].length;
      const rest = l.body.slice(k[0].length).trim();
      if (rest) { entries.push({ key, line: i, node: inline(i, col + (l.body.slice(k[0].length).length - l.body.slice(k[0].length).trimStart().length)) }); i++; continue; }
      const j = content(i + 1);
      if (j < L.length && (L[j].indent > indent || (L[j].indent === indent && isDash(L[j])))) {
        const [node, next] = isDash(L[j]) ? list(j, L[j].indent) : map(j, L[j].indent);
        node.line = i; entries.push({ key, line: i, node }); i = next;
      } else { entries.push({ key, line: i, node: { t: 'val', value: null, line: i, from: col, to: col } }); i++; }
    }
    return [{ t: 'map', entries, line: start }, i];
  }
  function list(start, indent) {
    const items = []; let i = start;
    for (;;) {
      i = content(i); if (i >= L.length) break;
      const l = L[i];
      if (l.indent !== indent || !isDash(l)) { if (l.indent > indent) throw bad('an indent does not line up', i); break; }
      const after = l.body.slice(1).trimStart(), col = l.indent + l.body.length - after.length;
      if (!after) throw bad('an empty list item', i);
      if (!/^[{["']/.test(after) && /^[^:#]+:(\s|$)/.test(after)) {
        const [node, next] = map(i, col, { indent: col, body: after, comment: l.comment });
        items.push({ line: i, node }); i = next;
      } else { items.push({ line: i, node: inline(i, col) }); i++; }
    }
    return [{ t: 'list', indent, items }, i];
  }
  const [tree, end] = map(0, 0);
  if (content(end) < L.length) throw bad('a line does not belong to the block', content(end));
  return tree;
}
/** The tree as plain data. */
export function toPlain(node) {
  if (!node) return null;
  if (node.t === 'map') return Object.fromEntries(node.entries.map((e) => [e.key, toPlain(e.node)]));
  if (node.t === 'list') return node.items.map((x) => toPlain(x.node));
  return structuredClone(node.value);
}
/** The node at `path` in a tree, or null. */
export function nodeAt(tree, path) {
  let n = tree;
  for (const k of path) { n = n?.t === 'map' ? n.entries.find((e) => e.key === k)?.node : null; if (!n) return null; }
  return n;
}
/** The plain data the block holds. */
export const read = (text) => toPlain(parse(text));

/* ---------- writing ---------- */
const fmt = (v) => (v === null || v === undefined ? '""' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : Array.isArray(v) ? `[${v.map(fmt).join(', ')}]` : typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${fmt(x)}`).join(', ')} }` : JSON.stringify(String(v)));
/** A line with its columns from..to replaced by `text`; a comment after them keeps its column where it can. */
function put(line, from, to, text) {
  const c = scan(line).comment;
  if (c >= to) return line.slice(0, from) + text + ' '.repeat(Math.max(1, c - (from + text.length))) + line.slice(c);
  return line.slice(0, from) + text + line.slice(to);
}
/** A key's line with what follows its colon replaced by `tail` (' []', or '' for a block under it), its comment kept. */
function keyOnly(line, tail) {
  const k = scan(line), colon = line.indexOf(':', k.indent) + 1, end = k.indent + k.body.length;
  return k.comment < 0 ? line.slice(0, colon) + tail : put(line, colon, end, tail);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const nameOf = (x) => { const n = x && typeof x === 'object' ? x.name : x; return n == null ? n : String(n); };
const moot = (why, held) => ({ moot: why, held });

/** The block with `path` set to `value`, where it holds `was` (undefined: whatever it holds). A key the block lacks is
 * added after the last line of its group. */
function setAt(text, path, value, was) {
  const tree = parse(text), lines = text.split('\n'), n = nodeAt(tree, path);
  if (n && (n.t !== 'val' || (n.value && typeof n.value === 'object'))) return moot('shape');
  const now = n?.value ?? null;
  if (same(now, value ?? null)) return { text };
  if (was !== undefined && !same(now, was)) return moot('changed', now);
  const done = () => ({ text: lines.join('\n'), next: value });
  if (n) {
    const l = lines[n.line];
    if (value === undefined) lines.splice(n.line, 1);
    else if (value === null) lines[n.line] = put(l, n.from, n.to, '').trimEnd();
    else lines[n.line] = put(l, n.from, n.to, `${l[n.from - 1] === ':' ? ' ' : ''}${fmt(value)}`); // an empty value starts right after its colon
    return done();
  }
  const parent = path.length > 1 ? nodeAt(tree, path.slice(0, -1)) : tree;
  if (parent?.t !== 'map' || !parent.entries.length) return moot('group');
  const last = parent.entries.at(-1), end = lastLine(last.node, last.line), indent = scan(lines[last.line]).indent;
  lines.splice(end + 1, 0, `${' '.repeat(indent)}${path.at(-1)}: ${fmt(value)}`);
  return done();
}
const lastLine = (node, line) => (node.t === 'map' ? Math.max(line, ...node.entries.map((e) => lastLine(e.node, e.line))) : node.t === 'list' ? Math.max(line, ...node.items.map((x) => lastLine(x.node, x.line))) : node.line ?? line);

/** The list at `path` written as `next`, changing only the items that differ (one run of them, between the items that
 * stay at its start and its end). A flow list becomes a block list once it holds items; an empty one is `[]`. */
function listAt(text, path, next) {
  const tree = parse(text), lines = text.split('\n'), n = nodeAt(tree, path);
  const was = toPlain(n) ?? [], done = () => ({ text: lines.join('\n'), next });
  if (same(was, next)) return { text };
  const keyLine = n.line;
  const keyIndent = scan(lines[keyLine]).indent;
  if (n.t === 'val') { // `key: []` (or empty): the items go under it, one a line
    if (was.length) { lines[keyLine] = put(lines[keyLine], n.from, n.to, fmt(next)); return done(); } // written on one line, it stays so
    lines[keyLine] = keyOnly(lines[keyLine], '');
    lines.splice(keyLine + 1, 0, ...next.map((v) => `${' '.repeat(keyIndent + 2)}- ${fmt(v)}`));
    return done();
  }
  let p = 0; while (p < was.length && p < next.length && same(was[p], next[p])) p++;
  let s = 0; while (s < was.length - p && s < next.length - p && same(was[was.length - 1 - s], next[next.length - 1 - s])) s++;
  const oldMid = n.items.slice(p, was.length - s), newMid = next.slice(p, next.length - s);
  if (oldMid.some((x) => x.node.t !== 'val')) return moot('shape'); // an item over several lines
  if (!next.length) { // the last item goes: the key says `[]` again
    for (const x of [...n.items].reverse()) lines.splice(x.line, 1);
    lines[keyLine] = keyOnly(lines[keyLine], ' []');
    return done();
  }
  const dash = n.indent;
  // replaced in place, one for one; then the rest removed, or added after the last item before them
  const both = Math.min(oldMid.length, newMid.length);
  for (let i = 0; i < both; i++) { const x = oldMid[i].node; lines[x.line] = put(lines[x.line], x.from, x.to, fmt(newMid[i])); }
  for (const x of oldMid.slice(both).reverse()) lines.splice(x.line, 1);
  if (newMid.length > both) {
    const prev = n.items[p + both - 1], before = prev ? lastLine(prev.node, prev.line) : null, after = n.items[p + both]?.line;
    const at = before != null ? before + 1 : after != null ? after : keyLine + 1;
    lines.splice(at, 0, ...newMid.slice(both).map((v) => `${' '.repeat(dash)}- ${fmt(v)}`));
  }
  return done();
}

/** One item of the list at `path`, found by name: added, changed or removed (see the top). */
function itemAt(text, op) {
  const n = nodeAt(parse(text), op.path);
  if (!n) return op.to === null ? { text } : moot('group');
  const items = toPlain(n) ?? [];
  if (!Array.isArray(items)) return moot('shape');
  const at = op.match == null ? -1 : items.findIndex((x) => nameOf(x) === op.match);
  let to = op.to;
  if (op.patch) {
    if (at < 0) return moot('gone');
    const cur = items[at], obj = cur && typeof cur === 'object' ? cur : { name: cur };
    to = { ...obj, ...op.patch };
    if (same(obj, to)) return { text };
  }
  const name = nameOf(to), twin = to == null ? -1 : items.findIndex((x, i) => i !== at && nameOf(x) === name);
  if (op.match != null && at < 0) {
    if (to == null) return { text }; // already gone
    if (twin >= 0 && same(items[twin], to)) return { text }; // already there
    return moot('gone');
  }
  if (twin >= 0) return twin >= 0 && at < 0 && same(items[twin], to) ? { text } : moot('taken');
  // an item written twice is one to the person: changed or removed, both go
  const next = at < 0 ? items.toSpliced(op.at ?? items.length, 0, to) : items.flatMap((x, i) => (i === at && to != null ? [to] : nameOf(x) === op.match ? [] : [x]));
  return listAt(text, op.path, next);
}

/** Whether `after` reads as `before` with `path` holding `next` (undefined: the key gone) and nothing else changed. */
function only(before, after, path, next) {
  const want = read(before), at = path.slice(0, -1).reduce((o, k) => o[k], want), k = path.at(-1);
  if (next === undefined) delete at[k]; else at[k] = next;
  return same(read(after), want);
}
/** The block with one edit made: { text }, or { moot: why } when the edit does not fit what it holds. What comes back
 * has been read again: only the edit's own field differs. */
export function apply(text, op) {
  const t = String(text ?? '');
  try {
    const out = op.kind === 'set' ? setAt(t, op.path, op.value, op.was) : itemAt(t, op);
    return out.moot || out.text === t || only(t, out.text, op.path, out.next) ? out : moot('unsafe');
  } catch { return moot('unsafe'); }
}
/** Whether the block already holds the edit. */
export const holds = (text, op) => { const r = apply(text, op); return !r.moot && r.text === String(text ?? ''); };
/** The edit that puts back what `text` holds, once `op` is made over it (Undo). */
export function inverse(text, op) {
  const data = read(text), at = (p) => p.reduce((o, k) => (o == null ? o : o[k]), data);
  if (op.kind === 'set') return { kind: 'set', path: op.path, value: at(op.path), was: op.value };
  const items = at(op.path) || [], cur = op.match == null ? null : items.find((x) => nameOf(x) === op.match) ?? null;
  if (op.match == null) return { kind: 'item', path: op.path, match: nameOf(op.to), to: null };
  if (op.to === null) return { kind: 'item', path: op.path, match: null, to: cur, at: items.findIndex((x) => nameOf(x) === op.match) };
  if (op.patch) return { kind: 'item', path: op.path, match: op.match, patch: Object.fromEntries(Object.keys(op.patch).map((k) => [k, cur && typeof cur === 'object' ? cur[k] ?? '' : ''])) };
  return { kind: 'item', path: op.path, match: nameOf(op.to), to: cur };
}

/** The change from the block `before` to `after`, as text that occurs exactly once in the page `md`: [{ old_str,
 * new_str }]. Each changed line is matched whole, whatever the page holds when the text is written: the text starts with
 * the line break before the lines and goes on past the one after them, to the first character of the next line with
 * words ("after: 2" is never found inside "after: 20"). It does not end in the line break itself, which a tool may trim,
 * and does not hold the rest of that next line, which somebody else may be changing. At the block's ends the line break
 * and the character are its fence's. Whole lines join, one at a time, only until the place is found once, and by its
 * keys: the `enabled` under `github:` takes that line with it, whatever the other sources are turned to meanwhile. */
export function editsOf(md, before, after) {
  const lost = () => Object.assign(new Error('Settings: the block is not found once in the hub'), { code: 'settings_unsafe' });
  const at = blockOf(md); if (at?.text !== before) throw lost();
  const page = md.slice(0, at.start) + after + md.slice(at.end);
  if (blockOf(page)?.text !== after) throw lost();
  const open = md.slice(0, at.start).split('\n').at(-2), shut = md.slice(at.end).split('\n')[0]; // the fence
  const a = [open, ...before.split('\n').slice(0, -1)], b = [open, ...after.split('\n').slice(0, -1)];
  let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0; while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const times = (str) => md.split(str).length - 1, key = p < a.length - s ? /^\s*(?!- )[^\s:"'#][^:]*:|.*/.exec(a[p])[0] : '';
  for (let lo = p, hi = a.length - s; ; ) { // the old lines lo to hi (hi not among them)
    const next = /^\s*\S/.exec([...a.slice(hi), shut].join('\n'))[0];
    const text = (lines) => ['', ...lines, next].join('\n'), old = text(a.slice(lo, hi));
    const placed = times(['', ...a.slice(lo, p), key].join('\n')) === 1 || (!key && hi > lo);
    if (placed && times(old) === 1) return [{ old_str: old, new_str: text(b.slice(lo, b.length - (a.length - hi))) }];
    if (!lo && (!placed || hi === a.length)) throw lost();
    if (lo && (!placed || p - lo <= hi - (a.length - s) || hi === a.length)) lo--; else hi++;
  }
}

/* ---------- what the page offers to change ---------- */
/** Working hours as Settings writes them, "09:00-18:00": { start, end } in minutes, or null. */
export function hoursOf(v) {
  const m = /^\s*(\d{1,2}):(\d\d)\s*[-–]\s*(\d{1,2}):(\d\d)\s*$/.exec(String(v ?? ''));
  if (!m) return null;
  const start = +m[1] * 60 + +m[2], end = +m[3] * 60 + +m[4];
  return m[2] < 60 && m[4] < 60 && start < end && end <= 24 * 60 ? { start, end } : null;
}
export const hoursText = ({ start, end }) => [start, end].map((x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`).join('-');
/** The sources Settings can turn on and off, in the order it lists them, with what each needs before it can run. */
export const SOURCES = [
  ['slack', 'Slack', (s) => !!s.user_id && !/^</.test(s.user_id)],
  ['calendar', 'Calendar', (s) => !!s.calendar_id && !/^</.test(s.calendar_id)],
  ['transcripts', 'Meeting notes', (s) => !!s.kind && s.kind !== 'none'],
  ['linear', 'Linear', (s) => (s.team_keys || []).length > 0 || (!!s.assignee && !/^</.test(s.assignee))],
  ['github', 'GitHub', (s) => !!s.username && !/^</.test(s.username)],
  ['work_gmail', 'Gmail', () => true],
  ['personal_sheet', 'Personal sheet', (s) => !!s.sheet_url],
];
/** The options the page lets the owner change: key, kind, label, what it does. */
export const OPTIONS = [
  ['prepare_drafts', 'switch', 'Prepare drafts', 'Fetch writes replies, nudges and briefs for you to copy.'],
  ['draft_tone', 'text', 'Tone of drafts', 'How the drafts should sound, in a few words.'],
  ['nudge_after_working_days', 'number', 'Nudge after', 'Working days of silence before Fetch drafts a nudge.'],
  ['prep_lookahead_working_days', 'number', 'Prepare meetings', 'Working days ahead a meeting gets its prep.'],
  ['log_own_work', 'switch', 'Log your own work', 'What you finish unasked is kept as done.'],
  ['open_todo_target', 'number', 'Open to-do target', 'Above 0, the run report names the open to-dos past this many.'],
];
