// TEXT. Words read as what they are. Two helpers the page's record module uses for a trail line: where it happened,
// short enough for a row, and how long ago. And a prep's plain text read as a brief, for the page to draw:
//   briefOf(text)   its parts, each a heading (or none) over runs of text, of links and of list items
//   webUrl(u)       an address the page may open (http or https), or null
//   bareUrl(found)  an address found in running words, without the sentence's own full stop or bracket
//   shortUrl(u)     a bare address short enough to read
//   linkName(u)     what an address opens, in words, where it says so ("Slack message", "MOB-214"), or null
//   settledOf(d, o) the points decided and still open, from the record's two lists
//   pointOf(p)      a point and what it says in brackets at its end
//   leadOf(words)   a list item's name and its words ("Nora: …")
//   clip(s, max)    words cut to a length, never inside a character the reader sees as one
// Pure (no DOM); test/text.test.mjs checks them in Node. (The trail helpers moved from the first version's
// src/lists.mjs; the rest of that module served the first version only and stayed behind.)
import { dIdx, dayLabel, hasTime, keyOf, now, todayKey } from './days.mjs';

/** Where a trail line happened, short enough for a row: "#channel", a person's name for a DM, a note's name. */
export function whereShort(where) {
  const w = String(where || '').trim();
  const note = w.match(/^Meeting note\s+["“](.+?)["”]?$/); if (note) return note[1];
  if (/^Slack group DM/i.test(w)) return 'Group DM';
  const dm = w.match(/^Slack DM\s*(.*)$/i); if (dm) return dm[1] || 'DM';
  return w.replace(/^(Slack|Linear)\s+/i, '') || w;
}
/** A stamp as an inbox shows it: "now", "25m", "3h", "2d", then "26 Nov". */
export function ago(at) {
  if (!at) return '';
  const then = hasTime(at) ? new Date(at) : new Date(`${keyOf(at)}T12:00`);
  const min = Math.round((now() - then) / 6e4);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  if (min < 24 * 60 && keyOf(then) === todayKey()) return `${Math.floor(min / 60)}h`;
  const d = -dIdx(keyOf(then));
  return d < 7 ? `${Math.max(d, 1)}d` : dayLabel(keyOf(then)).split(' ').slice(1).join(' ');
}

/* ---------- a prep's text as a brief ---------- */
/** An address the page may open: http or https, and one a browser can read. As a link's target, or null. */
export function webUrl(u) {
  const s = String(u || '').trim();
  if (!/^https?:\/\/\S+$/i.test(s)) return null;
  try { const x = new URL(s); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}
/** An address as it was meant, found in running words: without the full stop, comma or bracket that only ends the
 * sentence around it. A closing bracket stays when the address opened it (…/Rust_(language)). */
export function bareUrl(found) {
  let s = String(found || '');
  for (;;) {
    const cut = /[.,;:!?]$/.test(s) || (s.endsWith(')') && s.split(')').length > s.split('(').length);
    if (!cut) return s;
    s = s.slice(0, -1);
  }
}
/** A bare address short enough to read: its host (no "www.") and its path, with no query and no fragment. One too
 * long keeps its host and its last part; still too long, it is cut. */
export function shortUrl(u, max = 40) {
  let x; try { x = new URL(u); } catch { return String(u || ''); }
  const host = x.host.replace(/^www\./, ''), parts = x.pathname.split('/').filter(Boolean).map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
  const whole = [host, ...parts].join('/'), ends = `${host}/…/${parts.at(-1)}`;
  return whole.length <= max ? whole : parts.length > 1 && ends.length <= max ? ends : `${whole.slice(0, max - 1)}…`;
}
/** What one line of a prep is: a link (`Label | https://…`, or an address alone), a list item (`- `), else text. */
function lineOf(line) {
  const l = line.trim(), item = /^[-*•]\s+(.*)$/.exec(l), words = item ? item[1].trim() : l;
  const named = /^(.*\S)\s*\|\s*(\S+)$/.exec(words), url = webUrl(bareUrl(named ? named[2] : words));
  if (url) return { kind: 'links', value: { label: named ? named[1] : '', url } };
  return item ? { kind: 'list', value: words } : { kind: 'text', value: l };
}
/**
 * A prep's plain text as a brief. The automation writes it in parts a blank line apart, each a bare heading (About,
 * Read first, What to know, Bring) over its lines: sentences, `Label | https://…` references, `- ` points. The answer
 * is those parts, [{ head, body }]: `head` the part's first line when it is short, ends in no full stop and has lines
 * under it (else null); `body` its lines in order as runs, lines of one kind that follow each other together:
 *   { kind: 'text', lines }    sentences, as written
 *   { kind: 'links', items }   [{ label, url }]: a named reference, or an address alone (label '')
 *   { kind: 'list', items }    points, without their dash
 * Every line of the text is in the answer once: what follows no shape is text. Only an http(s) address is a link.
 */
export function briefOf(text) {
  const parts = String(text || '').trim().split(/\n\s*\n/).filter((part) => part.trim());
  return parts.map((part) => {
    let lines = part.split('\n').map(lineOf), head = null;
    const first = lines[0], value = first.kind === 'text' ? first.value : '', named = /^([A-Z][^:.?!]{1,32}(?:\([^)]*\))?):(?:\s+(\S.*))?$/.exec(value), inline = lines.filter((l) => l.kind === 'text' && leadOf(l.value).name).length;
    // two lines that start with a name and a colon in one part: a list of names
    if (named?.[2] && inline > 1) lines = lines.map((l) => (l.kind === 'text' && leadOf(l.value).name ? { kind: 'list', value: l.value } : l));
    else if (lines.length > 1 && value && value.length <= 32 && !/[.?!:]$/.test(value)) { head = value; lines = lines.slice(1); }
    else if (named && !named[2] && lines.length > 1) { head = named[1]; lines = lines.slice(1); }
    else if (named?.[2] && parts.length > 1) { head = named[1]; lines = [lineOf(named[2]), ...lines.slice(1)]; } // "Question: …"
    const body = [];
    for (const { kind, value: v } of lines) {
      const run = body.at(-1)?.kind === kind ? body.at(-1) : body[body.push(kind === 'text' ? { kind, lines: [] } : { kind, items: [] }) - 1];
      (run.lines || run.items).push(v);
    }
    return { head, body };
  });
}
/** What a part of a sheet is for, by its heading as the guides name it: `ask` (what is asked of the person: read
 * first), `answer` (words ready to send), or null. */
export const roleOf = (head) => (/^(?:the )?(?:question|goal|about|ask)\b/i.test(head || '') ? 'ask' : /^draft (?:answer|reply)\b/i.test(head || '') ? 'answer' : null);
/** A list item that starts with a name and a colon ("Nora Lind: …", "This week (Nora): …"): { name, words }. */
export function leadOf(line) {
  const m = /^([^:.;?!"“]{2,48}):\s+(\S[\s\S]*)$/.exec(line);
  return m ? { name: m[1], words: m[2] } : { name: '', words: line };
}
/** A list of points as the record holds it: `;` or a new line between two, never inside brackets or quotes. */
const pointsIn = (v) => {
  const out = [], s = String(v || ''), ends = { '(': ')', '[': ']', '“': '”', '"': '"' }, open = []; let at = '';
  const closes = (i, end) => { const j = s.indexOf(end, i + 1), line = s.indexOf('\n', i); return j > 0 && (line < 0 || j < line); };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (open.length && c === open.at(-1)) open.pop();
    else if (ends[c] && closes(i, ends[c])) open.push(ends[c]); // one never closed on its line holds nothing
    if (c === '\n' || (c === ';' && !open.length && !(/\S/.test(s[i + 1] || ' ') && /https?:\/\/\S*$/.test(at)))) { out.push(at); at = ''; open.length = 0; } else at += c;
  }
  return [...out, at].map((x) => x.trim().replace(/^[-•*]\s+/, '')).filter(Boolean);
};
const NOTHING = /^(?:nothing|none|n\/a|no decisions?|not)(?: (?:yet|decided|so far|decided yet))?[.]?$/i;
/** What is decided and what is still open. "Nothing yet" is no point; what follows it in Decided is not decided either
 * (a wish, a proposal), so it is still open. */
export function settledOf(decided, stillOpen) {
  const d = pointsIn(decided), o = pointsIn(stillOpen).filter((x) => !NOTHING.test(x)), real = d.filter((x) => !NOTHING.test(x));
  return NOTHING.test(d[0] || '') ? { decided: [], open: [...o, ...real] } : { decided: real, open: o };
}
/** A point as { words, aside }: what it says in brackets at its end, when that is long, reads better under it. */
export function pointOf(p) {
  const m = /^(.{6,}?)\s*\(([^()]{24,})\)\.?$/.exec(p), up = (s) => (/^[a-z][a-z]/.test(s) && !/^https?:/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);
  return m ? { words: up(m[1]), aside: up(m[2]) } : { words: up(p), aside: '' };
}
/** What an address opens, in words, when the address says so; else null. */
export function linkName(u) {
  let x; try { x = new URL(u); } catch { return null; }
  const host = x.host.replace(/^www\./, ''), path = x.pathname;
  if (/(?:^|\.)slack\.com$/.test(host) && /^\/archives\/[^/]+\/p\d+/.test(path)) return 'Slack message';
  if (/(?:^|\.)(?:notion\.so|notion\.com|notion\.site)$/.test(host)) return 'Notion page';
  if (/(?:^|\.)figma\.com$/.test(host)) return 'Figma file';
  if (host === 'linear.app') return /\/issue\/([A-Z][A-Z0-9]*-\d+)/.exec(path)?.[1] ?? null;
  if (host === 'github.com') { const m = /^\/[^/]+\/([^/]+)\/(?:pull|issues)\/(\d+)/.exec(path); return m ? `${m[1]} #${m[2]}` : null; }
  return null;
}
/** The first `max` characters of some words, with … when there were more. A character is one the reader sees: an emoji
 * joined from several is kept or left out whole. */
const LETTERS = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function clip(s, max) {
  let out = '', n = 0;
  for (const { segment } of LETTERS.segment(String(s))) { if (n++ === max) return `${out.trimEnd()}…`; out += segment; }
  return out;
}
