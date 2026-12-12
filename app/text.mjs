// TEXT. Two helpers the page's record module uses for a trail line: where it happened, short enough for a row, and how
// long ago. Pure (no DOM); test/text.test.mjs checks them in Node. (Moved from the first version's src/lists.mjs; the
// rest of that module served the first version only and stayed behind.)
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
