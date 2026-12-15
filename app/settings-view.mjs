// SETTINGS, THE VIEW. What the owner's Settings (on their hub: app/record/hub.mjs) look like on the page, as HTML from
// plain state; main.js keeps the state, runs each press (data-do="set…") and saves through the record. Pure.
// What only the owner can know is what they change here: working hours, the options, their own rules, and which
// sources are on. What Fetch keeps up to date itself (areas, types, projects, key people) and what lives in the
// scheduled task (schedule, model, template version) is shown, folded, with who keeps it (design.md, Settings).
import { OPTIONS, SOURCES, hoursOf, hoursText } from './record/settings.mjs';

const H = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NEXT = 'The next run uses it.';
/** Where meeting notes come from (sources.transcripts.kind), in words: the kinds the template names, else the value
 * with its underscores as spaces; nothing for none. */
const NOTES = { notion_ai_meeting_notes: 'Notion AI meeting notes', notion_database: 'A Notion database', google_drive: 'Google Drive' };
export const notesFrom = (kind) => (!kind || kind === 'none' ? '' : NOTES[kind] || String(kind).replace(/_/g, ' '));
/** What a built-in source reads, in a few words (its row's line): Slack's channels, Linear's teams, Ashby's tasks; the
 * parts of HiBob and HubSpot that are on (a part is on unless it says false). */
export function readsOf(k, s = {}) {
  if (k === 'slack') return [`${(s.channels || []).length + (s.review_channels || []).length + (s.maybe_channels || []).length} channels`, s.watch_dms_and_mentions ? 'DMs and mentions' : ''].filter(Boolean).join(', ');
  if (k === 'calendar') return s.calendar_id || '';
  if (k === 'linear') return (s.team_keys || []).join(', ');
  if (k === 'github') return [s.username, ...(s.repos || [])].filter(Boolean).join(', ');
  if (k === 'transcripts') return notesFrom(s.kind);
  if (k === 'personal_sheet') return s.tasks_tab || '';
  if (k === 'ashby') return 'Your pending tasks';
  const parts = k === 'hibob' ? [s.tasks !== false && 'your tasks', s.leadership !== false && 'leadership names'] : k === 'hubspot' ? ['your tasks', s.deals !== false && 'deals you own'] : [];
  return parts.filter(Boolean).join(' · ').replace(/^./, (c) => c.toUpperCase());
}
/** The words for where a save stands, under its group. */
function line(st) {
  if (!st) return '';
  if (st.phase === 'saving') return `<p class="sg-say" role="status" data-phase="saving">Saving to your hub in Notion…</p>`;
  if (st.phase === 'checking') return `<p class="sg-say" role="status" data-phase="saving">Notion did not answer. Checking whether it took the change…</p>`;
  if (st.phase === 'saved') return `<p class="sg-say" role="status" data-phase="saved">Saved in Notion. ${NEXT}</p>`;
  if (st.phase === 'moot') return `<p class="sg-say" role="status" data-phase="error">Not saved: your Settings changed in Notion since the page read them (${H(st.why)}). Showing what Notion holds.</p>`;
  return `<p class="sg-say" role="status" data-phase="error">Not saved in Notion${st.err?.message ? `: ${H(st.err.message)}` : ''}. Showing what Notion holds. <button type="button" class="k-button" data-variant="secondary" data-size="s" data-do="setretry" data-arg="${H(st.group)}">Retry</button></p>`;
}

/** The Settings view: `st` is { phase: 'reading' | 'ready' | 'error', hub, err, edit, saves: { group: save }, open },
 * `h` the page's pieces: { icon, folder (area name, sticker) → its folder, typeMark, phone }. */
export function settingsHTML(st, h) {
  const head = `<header class="vh"><div class="vh-t"><h1>Settings</h1>${h.phone ? '' : '<span class="soft">On your hub in Notion. What you change here, the next run uses.</span>'}</div><span class="grow"></span>${st.hub ? `<a class="k-button" data-variant="ghost" data-size="s" href="${H(st.hub.url)}" target="_blank" rel="noopener noreferrer">Open in Notion${h.icon('arrow-up-right')}</a>` : ''}</header>`;
  if (st.phase !== 'ready') {
    const body = st.phase === 'error'
      ? `<div class="sg-wait" role="status"><p class="sg-wait-t">${H(st.err?.title || 'Your Settings could not be read')}</p><p class="soft">${H(st.err?.text || '')}</p><button type="button" class="k-button" data-variant="secondary" data-size="s" data-do="setread">Try again</button></div>`
      : `<div class="sg-wait" role="status" data-reading><p class="sg-wait-t">Reading your Settings</p><p class="soft">From your hub in Notion.</p></div>`;
    return `${head}<div class="k-card sheet your-settings"><div class="sg-scroll" data-pane="settings">${body}</div></div>`;
  }
  const d = st.hub.data || {}, p = d.person || {}, o = d.options || {}, src = d.sources || {}, busy = (g) => ['saving', 'checking'].includes(st.saves[g]?.phase);
  const row = (label, value, { note = '', act = '', id = '' } = {}) => `<div class="sg-r"${id ? ` data-row="${H(id)}"` : ''}><div class="sg-l"><span class="sg-k">${H(label)}</span>${note ? `<span class="sg-n">${note}</span>` : ''}</div><div class="sg-v">${value}</div>${act ? `<div class="sg-a">${act}</div>` : ''}</div>`;
  const ghost = (label, verb, arg, more = '') => `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="${verb}" data-arg="${H(arg)}"${more}>${H(label)}</button>`;
  const editing = (key) => st.edit === key;
  const form = (key, fields, { remove = '' } = {}) => `<div class="sg-f" data-form="${H(key)}">${fields}<div class="sg-fa"><button type="button" class="k-button" data-variant="accent" data-size="s" data-do="setsave" data-arg="${H(key)}">Save</button>${ghost('Cancel', 'setcancel', key)}${remove}</div></div>`;
  const val = (v) => (v === '' || v == null ? '<span class="soft">Not set</span>' : H(v));
  const sw = (on, key, label, off = false, match = null) => `<ui-switch class="k-switch" data-set-switch="${H(key)}"${match == null ? '' : ` data-set-match="${H(match)}"`} aria-label="${H(label)}"${on ? ' default-checked' : ''}${off ? ' disabled' : ''}><ui-switch-thumb></ui-switch-thumb></ui-switch>`;
  const group = (id, title, note, body) => `<section class="sg-s" aria-labelledby="set-h-${id}"${busy(id) ? ' aria-busy="true"' : ''}><div class="sg-h"><h2 id="set-h-${id}">${title}</h2><p class="soft">${note}</p></div>${body}${line(st.saves[id] && { ...st.saves[id], group: id })}</section>`;
  const fold = (id, title, note, body) => `<ui-collapsible class="sg-fold" data-set-fold="${id}"${st.open[id] ? ' default-open' : ''}><ui-collapsible-trigger><button type="button"><span class="sg-ft">${H(title)}</span><span class="soft">${H(note)}</span>${h.icon('chevron-down')}</button></ui-collapsible-trigger>${st.open[id] ? `<ui-collapsible-panel>${body}</ui-collapsible-panel>` : ''}</ui-collapsible>`;

  /* You: only the working hours are the owner's to change here */
  const hrs = hoursOf(p.working_hours), hk = 'hours';
  const hoursBody = editing(hk)
    ? form(hk, `<label class="k-field"><span class="k-label">Start</span><input type="time" step="900" data-field="start" value="${H(hoursText(hrs || { start: 540, end: 1080 }).split('-')[0])}"></label><label class="k-field"><span class="k-label">End</span><input type="time" step="900" data-field="end" value="${H(hoursText(hrs || { start: 540, end: 1080 }).split('-')[1])}"></label>${st.bad?.[hk] ? `<p class="sg-bad" role="alert">${H(st.bad[hk])}</p>` : ''}`)
    : H(hrs ? hoursText(hrs).replace('-', ' to ') : p.working_hours || 'Not set');
  const you = group('you', 'You', 'Your working hours shape Plan ahead and the times Fetch suggests.', `<div class="sg-rows">${[
    row('Working hours', hoursBody, { note: 'Monday to Friday', act: editing(hk) ? '' : ghost('Change', 'setedit', hk, busy('you') ? ' disabled' : ''), id: hk }),
    row('Name', val(p.name)), row('Role', val(p.role)), row('Email', val(p.email)),
    row('Time zone', val(p.timezone), { note: 'Your page keeps it too, so <code>/fetch:setup</code> changes both' }),
  ].join('')}</div>`);

  /* Sources: every tool one row, built-in or another connected tool (sources.other): its name, one short line of
     what is read (cut to one line; the whole of it on hover) and a switch */
  const what = (text, more = '') => `<span class="sg-src">${text ? `<span class="sg-what" title="${H(text)}">${H(text)}</span>` : ''}${more}</span>`;
  // a source the block lacks shows only when it is one set-up offers by its connector alone (SOURCES' fourth field)
  const tools = SOURCES.filter(([k, , , offer]) => src[k] || offer).map(([k, name, ready]) => {
    const s = src[k] && typeof src[k] === 'object' ? src[k] : {}, on = s.enabled === true, can = on || ready(s), reads = readsOf(k, s);
    return row(name, what(reads && !/^</.test(reads) ? reads : '', can ? '' : '<span class="soft">Set it up first with <code>/fetch:setup</code></span>'), { act: sw(on, `sources.${k}.enabled`, `Read ${name}`, !can || busy('sources')), id: `src-${k}` });
  });
  // on unless it says enabled: false (an entry written before it could be switched off has no `enabled`); found by its name
  const other = (Array.isArray(src.other) ? src.other : []).filter((x) => x && typeof x === 'object').map((x) => {
    const name = String(x.name || 'Another tool');
    return row(name, what(''), { act: sw(x.enabled !== false, 'sources.other.enabled', `Read ${name}`, !x.name || busy('sources'), x.name ? String(x.name) : null), id: `other-${name}` });
  });
  const sources = group('sources', 'Sources', 'Where Fetch looks for your work. Turn one off to stop reading it.', `<div class="sg-rows">${[...tools, ...other].join('')}</div>`);

  /* Options */
  const opt = OPTIONS.map(([k, kind, label, note]) => {
    const key = `opt:${k}`, v = o[k];
    if (kind === 'switch') return row(label, '', { note: H(note), act: sw(v === true, `options.${k}`, label, busy('options')), id: key });
    if (editing(key)) return row(label, form(key, kind === 'number'
      ? `<label class="k-field"><span class="k-label">${H(label)}</span><input type="number" min="0" max="${k === 'open_todo_target' ? 999 : 20}" step="1" inputmode="numeric" data-field="value" value="${H(v ?? 0)}"></label>${st.bad?.[key] ? `<p class="sg-bad" role="alert">${H(st.bad[key])}</p>` : ''}`
      : `<label class="k-field"><span class="k-label">${H(label)}</span><input type="text" data-field="value" value="${H(v ?? '')}" placeholder="Short, direct, friendly" autocomplete="off"></label>`), { note: H(note), id: key });
    const shown = kind === 'number' ? (k === 'open_todo_target' && !v ? 'Off' : `${v ?? 0}${/working_days/.test(k) ? ` working day${v === 1 ? '' : 's'}` : ''}`) : v;
    return row(label, val(shown), { note: H(note), act: ghost('Change', 'setedit', key, busy('options') ? ' disabled' : ''), id: key });
  });
  const options = group('options', 'Options', 'How Fetch prepares your work.', `<div class="sg-rows">${opt.join('')}</div>`);

  /* Your rules */
  const rules = Array.isArray(o.own_rules) ? o.own_rules.map(String) : [];
  const ruleForm = (key, text) => form(key, `<label class="k-field"><span class="k-label">Rule</span><textarea rows="2" data-field="value" placeholder="One standing rule, e.g. Asks from the support queue start as Maybe.">${H(text)}</textarea></label>${st.bad?.[key] ? `<p class="sg-bad" role="alert">${H(st.bad[key])}</p>` : ''}`, { remove: key === 'rule:new' ? '' : `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="setremove" data-arg="${H(key)}">Remove</button>` });
  const ruleRows = rules.map((r, i) => (editing(`rule:${i}`) ? `<li class="sg-rule">${ruleForm(`rule:${i}`, r)}</li>` : `<li class="sg-rule"><span>${H(r)}</span>${ghost('Change', 'setedit', `rule:${i}`, busy('rules') ? ' disabled' : '')}</li>`));
  const rulesBody = `${rules.length ? `<ol class="sg-list">${ruleRows.join('')}</ol>` : '<p class="soft sg-empty">No rules of your own yet.</p>'}${editing('rule:new') ? ruleForm('rule:new', '') : `<div class="sg-add">${ghost('Add a rule', 'setedit', 'rule:new', busy('rules') ? ' disabled' : '')}</div>`}`;
  const yours = group('rules', 'Your rules', 'Standing rules Fetch follows on top of its own. Its two safety rules always stand.', rulesBody);

  /* What Fetch keeps, and what lives in the scheduled task: folded */
  const names = (list, mark) => `<ul class="sg-kept">${list.map((x) => { const v = typeof x === 'object' && x ? x : { name: x }; return `<li>${mark ? mark(v) : ''}<span class="sg-kn">${H(v.name)}${v.kind ? ` <span class="soft">${H(v.kind)}</span>` : ''}</span>${v.covers ? `<span class="soft sg-kc">${H(v.covers)}</span>` : ''}</li>`; }).join('')}</ul>`;
  const keeps = 'Fetch keeps this up to date';
  const areas = Array.isArray(d.areas) ? d.areas : [], types = Array.isArray(d.types) ? d.types : [], projects = Array.isArray(d.projects) ? d.projects : [];
  const people = src.slack?.key_people || [], hibob = src.hibob || {};
  // HiBob's leadership counts as key people on each run, never written here (automation-work-template.md, Step 2)
  const leaders = hibob.enabled === true && hibob.leadership !== false ? `<p class="soft sg-kp">Plus HiBob’s leadership${Array.isArray(hibob.leadership_titles) && hibob.leadership_titles.length ? ` (${hibob.leadership_titles.map(H).join(', ')})` : ''}, read on every run.</p>` : '';
  const setup = d.setup || {}, notion = d.notion || {};
  const kept = `<div class="sg-folds">${[
    fold('areas', 'Areas', keeps, areas.length ? names(areas, (a) => `<span class="area-m" aria-hidden="true">${h.folder(a.name, a.sticker)}</span>`) : '<p class="soft">None yet.</p>'),
    fold('types', 'Kinds of work', keeps, types.length ? names(types, (t) => h.typeMark(t.name)) : '<p class="soft">None yet.</p>'),
    fold('projects', 'Projects', keeps, projects.length ? names(projects) : '<p class="soft">None yet.</p>'),
    fold('people', 'Key people', keeps, `${people.length ? `<p class="sg-kp">${people.map(H).join(', ')}</p>` : leaders ? '' : '<p class="soft">None yet.</p>'}${leaders}`),
    fold('setup', 'Schedule and version', 'Lives in your scheduled task; /fetch:update changes it', `<div class="sg-rows">${[
      row('Schedule', val(setup.schedule)), row('Model', val(setup.model)), row('Template version', val(setup.template_version)),
      row('Task', val(setup.task_name)), row('Skipped updates', val((setup.skipped || []).join(', '))),
      ...Object.entries(notion).map(([k, v]) => row(k.replace(/_ds_id$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), `<code class="sg-id">${H(v)}</code>`)),
    ].join('')}</div>`),
  ].join('')}</div>`;
  return `${head}<div class="k-card sheet your-settings"><div class="sg-scroll" data-pane="settings">${you}${sources}${options}${yours}<section class="sg-s" aria-label="Kept for you">${kept}</section></div></div>`;
}
