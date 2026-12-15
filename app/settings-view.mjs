// SETTINGS, THE VIEW. What the owner's Settings (on their hub: app/record/hub.mjs) look like on the page, as HTML from
// plain state, and the words for how a change went; main.js keeps the state, runs each press (data-do="set…") and saves
// through the record. Pure.
// What only the owner can know is what they change here: working hours, the options, their own rules, and which
// sources are on. What Fetch keeps up to date itself (areas, types, projects, key people) and what lives in the
// scheduled task (schedule, model, template version) is shown, folded, with who keeps it (design.md, Settings).
// Each piece that can change on its own is named (data-part, inside a data-parts), so main.js redraws that piece and
// leaves the rest, a form being typed in among them, as it is on screen.
// A change is named by its control (`key`): 'hours', 'opt:<option>' (a form), 'options.<option>' and
// 'sources.<tool>.enabled' (a switch), 'rule:<its words>' and 'rule:new' (a form); a rule being added is saved as
// 'add:<its words>'.
import { OPTIONS, SOURCES, hoursOf, hoursText } from './record/settings.mjs';

const H = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Settings are typed by hand too, so a field may hold another shape than Fetch writes: each is read as what it is. */
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
/** Any value in words: a list with commas, a group as "key: value". */
const text = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k}: ${text(x)}`).join(', ') : String(v ?? ''));
const plain = (v) => v == null || typeof v !== 'object';

const optionOf = (key) => OPTIONS.find(([k]) => key === `opt:${k}` || key === `options.${k}`);
const isSwitch = (key) => /^(options|sources)\./.test(key);
/** What a change is about, as the view names it. */
export const settingName = (key) => (key === 'hours' ? 'Working hours' : /^(rule|add):/.test(key) ? 'Rule' : optionOf(key)?.[2] ?? SOURCES.find(([k]) => key === `sources.${k}.enabled`)?.[1] ?? 'Setting');
/** A field's value as its row shows it. */
export function shown(key, v) {
  if (key === 'hours') { const h = hoursOf(v); return h ? hoursText(h).replace('-', ' to ') : text(v); }
  if (isSwitch(key)) return v === true ? 'on' : v === false ? 'off' : text(v);
  if (typeof v !== 'number') return text(v);
  return key === 'opt:open_todo_target' && !v ? 'Off' : `${v}${/working_days/.test(key) ? ` working day${v === 1 ? '' : 's'}` : ''}`;
}
/** The one line that says a change is saved, naming it. `undone`: the change was Undo. */
export function savedWords(key, op, undone = false) {
  const name = settingName(key), many = key === 'hours';
  if (undone) return `Undone. ${/^(rule|add):/.test(key) ? 'The rule' : name} ${many ? 'are' : 'is'} as before.`;
  if (isSwitch(key)) return `${name} turned ${op.value ? 'on' : 'off'} from the next run.`;
  if (op.kind === 'item') return op.to == null ? 'Rule removed from the next run.' : `Rule ${op.match == null ? 'added' : 'changed'}. The next run uses it.`;
  return `${name} saved. The next run uses ${many ? 'them' : 'it'}.`;
}
/** Why nothing was saved, when the hub did not hold what the person saw (`st`: hub.mjs, 'moot'), and what they can do:
 * with their words still in the form (`form`), saving again is theirs to choose. `undo`: it was Undo, said in the toast. */
export function mootWords(key, { why, held }, { form = false, undo = false } = {}) {
  const rule = /^(rule|add):/.test(key), what = undo ? (rule ? 'The rule' : settingName(key)) : rule ? 'This rule' : 'This', were = undo && key === 'hours' ? 'were' : 'was';
  const end = (then = '') => (undo ? '' : ` Nothing was saved.${then}`), say = (words) => (undo ? `Not undone. ${words}` : words);
  if (why === 'changed') return say(`${what} ${held == null || held === '' ? `${were} emptied in Notion` : `changed in Notion to ${typeof held === 'string' && key !== 'hours' ? `“${held}”` : shown(key, held)}`} in the meantime.${end(form ? ' Save again to use yours instead.' : '')}`);
  if (why === 'gone') return say(`${what} was changed or removed in Notion in the meantime.${end(form ? ' Save again to add yours as a new rule.' : '')}`);
  if (why === 'taken') return say(`Notion holds this rule already.${end()}`);
  return say(`The page cannot change this without touching the rest of your Settings.${end()} Change it in Notion instead.`);
}

const button = (label, verb, arg, { variant = 'ghost', off = false } = {}) => `<button type="button" class="k-button" data-variant="${variant}" data-size="s" data-do="${verb}"${arg == null ? '' : ` data-arg="${H(arg)}"`}${off ? ' aria-disabled="true" data-disabled' : ''}>${H(label)}</button>`;
/** Where a change stands, beside its control: a save under way, or what stopped it (`retry`: it can be tried again). */
function sayOf(key, save, draft) {
  const line = (phase, words, more = '') => `<p class="sg-say" data-part="say" role="${phase === 'error' ? 'alert' : 'status'}" data-phase="${phase}">${H(words)}${more}</p>`;
  if (draft?.say) return line('error', draft.say);
  if (save?.phase === 'checking') return line('saving', 'Notion did not answer. Checking whether it took the change…');
  if (save?.phase === 'saving') return line('saving', save.op.to === null ? 'Removing from Notion…' : 'Saving to Notion…');
  if (save?.phase === 'error') return line('error', save.say, save.retry ? ` ${button('Retry', 'setretry', key, { variant: 'secondary' })}` : '');
  return '';
}

/** The Settings view: `st` is { phase: 'reading' | 'ready' | 'error', hub, url, err: { title, text }, stale: { title,
 * text, at } (a later read failed: what is shown is from `at`, and nothing can be changed), reading, drafts: { key:
 * { first, say, lost } }, saves: { key: { phase, op, say, retry } }, open }, `h` the page's pieces: { icon, folder (area
 * name, sticker) → its folder, typeMark, phone }. What a person types is set on the fields by main.js (`first` is what
 * each starts from), so typing never changes this HTML. */
export function settingsHTML(st, h) {
  const url = st.hub?.url || st.url;
  const head = `<header class="vh" data-part="head"><div class="vh-t"><h1>Settings</h1>${h.phone ? '' : '<span class="soft">On your hub in Notion. What you change here, the next run uses.</span>'}</div><span class="grow"></span>${url ? `<a class="k-button" data-variant="ghost" data-size="s" href="${H(url)}" target="_blank" rel="noopener noreferrer">Open in Notion${h.icon('arrow-up-right')}</a>` : ''}</header>`;
  const sheet = (body) => `${head}<div class="k-card sheet your-settings" data-pane="settings" data-part="sheet" data-parts>${body}</div>`;
  const wait = ({ title, text: more }, act = '') => `<div class="sg-wait" data-part="wait" role="status"${act ? '' : ' data-reading'}><p class="sg-wait-t">${H(title)}</p><p class="soft">${H(more)}</p>${act}</div>`;
  const again = button('Try again', 'setread', null, { variant: 'secondary' });
  if (st.phase === 'error') return sheet(wait(st.err, again));
  if (st.phase !== 'ready') return sheet(wait({ title: 'Reading your Settings', text: 'From your hub in Notion.' }));

  const d = obj(st.hub.data), p = obj(d.person), o = obj(d.options), src = obj(d.sources), locked = !!st.stale;
  const stale = !locked ? '' : wait(st.reading ? { title: 'Reading your Settings', text: `What you see was last read ${st.stale.at}.` } : { title: st.stale.title, text: `${st.stale.text} What you see was last read ${st.stale.at}. You can change it once it can be read again.` }, st.reading ? '' : again);
  const pending = (key) => (['saving', 'checking'].includes(st.saves[key]?.phase) ? st.saves[key] : null);
  /** A field's value now: the one being saved, until Notion answers. */
  const now = (key, v) => (pending(key) ? pending(key).op.value : v);
  const row = (id, label, value, { note = '', act = '', say = '' } = {}) => `<div class="sg-r" data-row="${H(id)}" data-part="${H(id)}" data-parts><div class="sg-l" data-part="l"><span class="sg-k">${H(label)}</span>${note ? `<span class="sg-n">${note}</span>` : ''}</div><div class="sg-v" data-part="v">${value}</div>${act ? `<div class="sg-a" data-part="a">${act}</div>` : ''}${say}</div>`;
  const form = (key, fields, more = '') => `<div class="sg-f" data-form="${H(key)}">${fields}<div class="sg-fa">${button('Save', 'setsave', key, { variant: 'accent' })}${button('Cancel', 'setcancel', key)}${more}</div></div>`;
  const val = (v) => (text(v) === '' ? '<span class="soft">Not set</span>' : H(text(v)));
  const sw = (on, key, label, off = false) => `<ui-switch class="k-switch" data-set-switch="${H(key)}" aria-label="${H(label)}"${on ? ' checked' : ''}${off || locked ? ' disabled' : ''}><ui-switch-thumb></ui-switch-thumb></ui-switch>`;
  const change = (key, off = false) => button('Change', 'setedit', key, { off: off || locked });
  const group = (id, title, note, body) => `<section class="sg-s" data-part="${id}" aria-labelledby="set-h-${id}"><div class="sg-h"><h2 id="set-h-${id}">${title}</h2><p class="soft">${note}</p></div>${body}</section>`;
  const rowsOf = (rows) => `<div class="sg-rows" data-parts>${rows.join('')}</div>`;
  const fold = (id, title, note, body) => `<ui-collapsible class="sg-fold" data-part="${id}" data-set-fold="${id}"${st.open[id] ? ' default-open' : ''}><ui-collapsible-trigger><button type="button"><span class="sg-ft">${H(title)}</span><span class="soft">${H(note)}</span>${h.icon('chevron-down')}</button></ui-collapsible-trigger>${st.open[id] ? `<ui-collapsible-panel>${body}</ui-collapsible-panel>` : ''}</ui-collapsible>`;
  /** A row whose value opens as a form: `fields(first)` its fields. One holding a list or a group is only shown. */
  const editable = (key, label, v, note, fields) => {
    const draft = st.drafts[key], shows = now(key, v);
    return row(key, label, draft ? form(key, fields(draft.first)) : val(shown(key, shows)), { note, act: draft || !plain(v) ? '' : change(key, !!pending(key)), say: sayOf(key, st.saves[key], draft) });
  };

  /* You: only the working hours are the owner's to change here */
  const you = group('you', 'You', 'Your working hours shape Plan ahead and the times Fetch suggests.', rowsOf([
    editable('hours', 'Working hours', p.working_hours, 'Monday to Friday', (first) => ['start', 'end'].map((f) => `<label class="k-field"><span class="k-label">${f === 'start' ? 'Start' : 'End'}</span><input type="time" step="900" data-field="${f}" value="${H(first[f])}"></label>`).join('')),
    row('name', 'Name', val(p.name)), row('role', 'Role', val(p.role)), row('email', 'Email', val(p.email)),
    row('timezone', 'Time zone', val(p.timezone), { note: 'Your page keeps it too, so <code>/fetch:setup</code> changes both' }),
  ]));

  /* Sources: each one on or off */
  const tools = SOURCES.filter(([k]) => src[k] != null && src[k] !== '').map(([k, name, ready]) => {
    const key = `sources.${k}.enabled`;
    if (plain(src[k]) || Array.isArray(src[k])) return row(`src-${k}`, name, val(src[k])); // not a group: there is nothing to turn on or off
    const s = src[k], on = now(key, s.enabled), can = s.enabled === true || on === true || ready(s);
    const what = k === 'slack' ? [`${list(s.channels).length + list(s.review_channels).length + list(s.maybe_channels).length} channels`, s.watch_dms_and_mentions ? 'DMs and mentions' : ''].filter(Boolean).join(', ')
      : k === 'calendar' ? text(s.calendar_id) : k === 'linear' ? text(s.team_keys) : k === 'github' ? text([s.username, ...list(s.repos)]) : k === 'transcripts' ? (s.kind === 'none' ? '' : text(s.kind)) : k === 'personal_sheet' ? text(s.tasks_tab) : '';
    return row(`src-${k}`, name, `<span class="sg-src">${what && !/^</.test(what) ? H(what) : ''}${can ? '' : '<span class="soft">Set it up first with <code>/fetch:setup</code></span>'}</span>`, { act: sw(on === true, key, `Read ${name}`, !can), say: sayOf(key, st.saves[key]) });
  });
  const other = list(src.other).map((x, i) => { const v = plain(x) ? { name: x } : x; return row(`other-${i}`, text(v.name) || 'Another tool', `<span class="sg-src">${H([v.kind, v.scope].map(text).filter(Boolean).join(' · '))}</span>`, { note: 'Always read' }); });
  const sources = group('sources', 'Sources', 'Where Fetch looks for your work. Turn one off to stop reading it.', rowsOf([...tools, ...other]));

  /* Options */
  const options = group('options', 'Options', 'How Fetch prepares your work.', rowsOf(OPTIONS.map(([k, kind, label, note]) => {
    const key = `opt:${k}`, flip = `options.${k}`;
    // a switch set to neither true nor false shows what it holds
    if (kind === 'switch') { const v = now(flip, o[k]); return row(key, label, v == null || typeof v === 'boolean' ? '' : val(v), { note: H(note), act: sw(v === true, flip, label), say: sayOf(flip, st.saves[flip]) }); }
    return editable(key, label, kind === 'number' ? o[k] ?? 0 : o[k], H(note), (first) => `<label class="k-field"><span class="k-label">${H(label)}</span>${kind === 'number'
      ? `<input type="number" min="0" max="${k === 'open_todo_target' ? 999 : 20}" step="1" inputmode="numeric" data-field="value" value="${H(first.value)}">`
      : `<input type="text" data-field="value" value="${H(first.value)}" placeholder="Short, direct, friendly" autocomplete="off">`}</label>`);
  })));

  /* Your rules: each known by its words. One being changed shows its new words while it is saved; one whose rule is gone
     from the hub keeps its form, after the rules that are there. */
  const own = o.own_rules, asList = own == null || own === '' || Array.isArray(own), rules = asList ? list(own) : [];
  const ruleForm = (key) => form(key, `<label class="k-field"><span class="k-label">Rule</span><textarea rows="2" data-field="value" placeholder="One standing rule, e.g. Asks from the support queue start as Maybe.">${H(st.drafts[key].first.value)}</textarea></label>`, key === 'rule:new' || st.drafts[key].lost ? '' : button('Remove', 'setremove', key));
  const ruleRow = (key, body, act, say) => `<li class="sg-rule" data-part="${H(key)}" data-parts>${body}${act ? `<div class="sg-a" data-part="a">${act}</div>` : ''}${say}</li>`;
  const words = (r) => `<span class="sg-rt" data-part="v">${H(r)}</span>`, formed = (key) => ruleRow(key, `<div class="sg-v" data-part="v">${ruleForm(key)}</div>`, '', sayOf(key, null, st.drafts[key]));
  const named = [...new Set(rules.filter(plain).map(String))], adds = Object.keys(st.saves).filter((k) => k.startsWith('add:') && pending(k) && !named.includes(k.slice(4)));
  const ruleRows = [
    ...named.map((r) => {
      const key = `rule:${r}`, save = pending(key), to = save?.op.to ?? r;
      return st.drafts[key] ? formed(key) : ruleRow(`rule:${to}`, words(to), change(`rule:${to}`, !!save), sayOf(key, st.saves[key]));
    }),
    ...rules.filter((r) => !plain(r)).map((r) => ruleRow(`shown:${text(r)}`, words(text(r)), '', '')),
    ...Object.keys(st.drafts).filter((k) => k.startsWith('rule:') && k !== 'rule:new' && !named.includes(k.slice(5))).map(formed),
    ...adds.map((k) => ruleRow(`rule:${k.slice(4)}`, words(k.slice(4)), '', sayOf(k, st.saves[k]))),
  ];
  const fresh = st.drafts['rule:new'];
  const yours = group('rules', 'Your rules', 'Standing rules Fetch follows on top of its own. Its two safety rules always stand.', `<div class="sg-rules" data-parts>${
    !asList ? `<p class="sg-empty" data-part="none">${H(text(own))}</p>` : ruleRows.length ? `<ol class="sg-list" data-part="list" data-parts>${ruleRows.join('')}</ol>` : '<p class="soft sg-empty" data-part="none">No rules of your own yet.</p>'}${
    fresh ? `<div class="sg-rule" data-part="rule:new" data-parts><div class="sg-v" data-part="v">${ruleForm('rule:new')}</div>${sayOf('rule:new', null, fresh)}</div>` : asList ? `<div class="sg-add" data-part="add">${button('Add a rule', 'setedit', 'rule:new', { off: locked })}</div>` : ''}</div>`);

  /* What Fetch keeps, and what lives in the scheduled task: folded */
  const names = (v, mark) => { const all = list(v); return all.length ? `<ul class="sg-kept">${all.map((x) => { const it = plain(x) ? { name: x } : obj(x), name = text(it.name ?? x); return `<li>${mark ? mark(name, it) : ''}<span class="sg-kn">${H(name)}${it.kind ? ` <span class="soft">${H(text(it.kind))}</span>` : ''}</span>${it.covers ? `<span class="soft sg-kc">${H(text(it.covers))}</span>` : ''}</li>`; }).join('')}</ul>` : '<p class="soft">None yet.</p>'; };
  const keeps = 'Fetch keeps this up to date', people = text(obj(src.slack).key_people), setup = obj(d.setup);
  const kept = `<div class="sg-folds" data-parts>${[
    fold('areas', 'Areas', keeps, names(d.areas, (name, a) => `<span class="area-m" aria-hidden="true">${h.folder(name, plain(a.sticker) ? a.sticker : null)}</span>`)),
    fold('types', 'Kinds of work', keeps, names(d.types, (name) => h.typeMark(name))),
    fold('projects', 'Projects', keeps, names(d.projects)),
    fold('people', 'Key people', keeps, people ? `<p class="sg-kp">${H(people)}</p>` : '<p class="soft">None yet.</p>'),
    fold('setup', 'Schedule and version', 'Lives in your scheduled task; /fetch:update changes it', `<div class="sg-rows">${[
      row('schedule', 'Schedule', val(setup.schedule)), row('model', 'Model', val(setup.model)), row('template', 'Template version', val(setup.template_version)),
      row('task', 'Task', val(setup.task_name)), row('skipped', 'Skipped updates', val(setup.skipped)),
      ...Object.entries(obj(d.notion)).map(([k, v]) => row(`notion-${k}`, k.replace(/_ds_id$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), `<code class="sg-id">${H(text(v))}</code>`)),
    ].join('')}</div>`),
  ].join('')}</div>`;
  return sheet(`${stale}${you}${sources}${options}${yours}<section class="sg-s" data-part="kept" aria-label="Kept for you">${kept}</section>`);
}
