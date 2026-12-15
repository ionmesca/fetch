// SETTINGS. One catalogue says everything about a setting: its key on the person's Settings page in Notion (CONTRACT,
// the Settings page), its words, the choices it offers, the one Fetch makes on its own, and where it sits. The dialog
// draws from it. Anything outside the catalogue is the person's own words, in Instructions; keys the page does not show
// stay on the Settings page as they are. Pure: no page and no Notion here (app/settings-view.mjs draws it,
// app/record/index.mjs reads and saves it).
//   NAV: blocks of sections ({ heading, sections }); a section holds groups ({ label, rows }), a group one card of rows.
//   kind 'pick'   one of a few choices: { value, label }
//        'many'   any of them, all on at first
//        'on'     on or off
//        'people' names from the record
//        'channels', 'names'  short names the person types
//        'text'   words the person types
//        'fact'   what the page config says (set-up wrote it into the task): shown, not changed here
//        'hours'  from and to
//        'areas', 'tools', 'words'  drawn by the view itself
/** Whole working days a run takes, 1 to 5 (CONTRACT): one the toggles do not offer is shown with none pressed. */
const WORKDAYS = ['1', '2', '3', '4', '5'];
const days = (...n) => n.map((d) => ({ value: String(d), label: d === 5 ? '1 week' : d === 1 ? '1 day' : `${d} days` }));
export const NAV = [
  { heading: null, sections: [
    { id: 'drafts', label: 'Drafts', icon: 'note-pencil', groups: [
      { label: 'Prepared drafts', rows: [
        { key: 'draft_kinds', kind: 'many', label: 'What to prepare', own: ['reply', 'nudge', 'brief', 'decision', 'prep'], choices: [{ value: 'reply', label: 'Replies' }, { value: 'nudge', label: 'Nudges' }, { value: 'brief', label: 'Agent briefs' }, { value: 'decision', label: 'Decisions' }, { value: 'prep', label: 'Meeting prep' }] },
        { key: 'draft_length', kind: 'pick', look: 'lines', label: 'Length', own: 'normal', choices: [{ value: 'short', label: 'Short', lines: 1 }, { value: 'normal', label: 'Normal', lines: 3 }, { value: 'detailed', label: 'Detailed', lines: 5 }] },
        { key: 'nudge_after', kind: 'pick', label: 'Nudge after', help: 'Working days with no reply', needs: 'nudge', own: '2', num: true, allow: WORKDAYS, choices: days(1, 2, 3, 4, 5) },
      ] },
      { label: 'Meeting prep', rows: [
        { key: 'prep_lookahead', kind: 'pick', label: 'Prepare ahead', help: 'Working days before a meeting', needs: 'prep', own: '2', num: true, allow: WORKDAYS, choices: days(1, 2, 3, 4, 5) },
        { key: 'one_to_one_prep', kind: 'on', label: 'Prepare 1:1s', needs: 'prep', own: true },
      ] },
    ] },
    { id: 'todos', label: 'To-dos', icon: 'list', groups: [
      { label: 'New asks', rows: [
        { key: 'key_people', kind: 'people', label: 'Key people', help: 'What they ask is always High', own: [], hint: 'Add a person' },
        { key: 'team_asks', kind: 'pick', label: 'Asks to my whole team start as', own: 'maybe', choices: [{ value: 'maybe', label: 'Maybe' }, { value: 'mine', label: 'Not started' }] },
      ] },
      { label: 'Finished work', rows: [
        { key: 'log_finished', kind: 'pick', label: 'Log', help: 'Work you finished that had no to-do', own: 'everything', choices: [{ value: 'everything', label: 'All' }, { value: 'shipped_or_decided', label: 'Shipped or decided' }, { value: 'off', label: 'Nothing' }] },
      ] },
    ] },
    { id: 'words', label: 'Instructions', icon: 'chat-text', groups: [{ label: null, rows: [{ key: 'instructions', kind: 'words', label: 'Instructions', own: '' }] }] },
  ] },
  { heading: 'Your work', sections: [
    { id: 'sources', label: 'Sources', icon: 'layer-group', groups: [
      { label: 'Connected tools', rows: [{ key: 'tools', kind: 'tools', label: 'Tools' }] },
      { label: 'Slack', rows: [
        { key: 'slack_channels', kind: 'channels', label: 'Channels to read', help: 'Your direct messages and mentions are always read', hint: 'Add a channel' },
        { key: 'maybe_channels', kind: 'channels', label: 'Channels that start as Maybe', help: 'For feedback and request channels', hint: 'Add a channel' },
      ] },
    ] },
    { id: 'areas', label: 'Areas', icon: 'folder', groups: [{ label: null, rows: [{ key: 'areas', kind: 'areas', label: 'Areas' }] }] },
    { id: 'you', label: 'You', icon: 'users', groups: [
      { label: 'Profile', rows: [
        { key: 'name', kind: 'fact', label: 'Name' },
        { key: 'name_keywords', kind: 'names', label: 'Also called', help: 'What colleagues write without tagging you', own: [], hint: 'Add a name' },
        { key: 'role', kind: 'text', label: 'Role' },
      ] },
      { label: 'Schedule', rows: [
        { key: 'hours', kind: 'hours', label: 'Working hours', own: '09:00-18:00' },
        { key: 'timezone', kind: 'fact', label: 'Time zone' },
      ] },
    ] },
  ] },
];
export const SECTIONS = NAV.flatMap((b) => b.sections);
const ROWS = new Map(SECTIONS.flatMap((s) => s.groups.flatMap((g) => g.rows.map((r) => [r.key, r]))));
export const rowOf = (key) => ROWS.get(key);
export const sectionOf = (key) => SECTIONS.find((s) => s.groups.some((g) => g.rows.some((r) => r.key === key)))?.id;
const LISTS = new Set(['people', 'channels', 'names']);
/** A setting's value: what the person chose when the catalogue still offers it, else what Fetch does on its own. A
 * choice a later version took away, or a value typed wrong in Notion, so falls back instead of reaching a run. */
export function valueOf(kept, key) {
  const r = ROWS.get(key), v = kept?.[key];
  if (v === undefined || v === null) return r.own ?? (LISTS.has(r.kind) ? [] : '');
  if (r.kind === 'pick') return r.choices.some((c) => c.value === String(v)) || r.allow?.includes(String(v)) ? String(v) : r.own;
  if (r.kind === 'many') return Array.isArray(v) ? r.choices.map((c) => c.value).filter((c) => v.includes(c)) : r.own;
  if (r.kind === 'on') return typeof v === 'boolean' ? v : r.own;
  if (LISTS.has(r.kind)) return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : r.own ?? [];
  return typeof v === 'string' ? v : r.own ?? '';
}
/** A setting as its line on the Settings page holds it: a count of days as a number, the rest as chosen. */
export const stored = (key, v) => (ROWS.get(key)?.num ? Number(v) : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The settings that differ from Fetch's own way (what Use defaults puts back). */
export const changed = (kept) => [...ROWS.keys()].filter((k) => rowOf(k).own !== undefined && !same(valueOf(kept, k), rowOf(k).own));
/** A channel as Slack writes it: `#`, lower case, no spaces; '' when nothing is left of it. */
export const channelName = (s) => { const n = String(s).trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, ''); return n && `#${n}`; };
