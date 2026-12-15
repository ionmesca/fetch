// TEXT. Words read as what they are. Two helpers the page's record module uses for a trail line: where it happened,
// short enough for a row, and how long ago. And a prep's plain text read as a brief, for the page to draw:
//   briefOf(text)   its parts, each a heading (or none) over runs of text, of links and of list items
//   webUrl(u)       an address the page may open (http or https), or null
//   bareUrl(found)  an address found in running words, without the sentence's own full stop or bracket
//   shortUrl(u)     a bare address short enough to read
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
  return String(text || '').trim().split(/\n\s*\n/).filter((part) => part.trim()).map((part) => {
    const lines = part.split('\n').map(lineOf), first = lines[0];
    const head = lines.length > 1 && first.kind === 'text' && first.value.length <= 32 && !/[.?!:]$/.test(first.value) ? first.value : null;
    const body = [];
    for (const { kind, value } of head == null ? lines : lines.slice(1)) {
      const run = body.at(-1)?.kind === kind ? body.at(-1) : body[body.push(kind === 'text' ? { kind, lines: [] } : { kind, items: [] }) - 1];
      (run.lines || run.items).push(value);
    }
    return { head, body };
  });
}
/** The first `max` characters of some words, with … when there were more. A character is one the reader sees: an emoji
 * joined from several is kept or left out whole. */
const LETTERS = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function clip(s, max) {
  let out = '', n = 0;
  for (const { segment } of LETTERS.segment(String(s))) { if (n++ === max) return `${out.trimEnd()}…`; out += segment; }
  return out;
}
