// SETTINGS, the dialog: sections on the left, groups of rows on the right, opened from Quick action. It is drawn by
// the script, so a page published before it has it too. Every control is a kit piece, or a UI SDK one the kit has no
// look for yet (the field that holds chips: ui-combobox). What it shows and saves is the person's Settings page in
// Notion (app/record/index.mjs, settings): a choice is saved at once, one line of that page, and "Saved" is said, with
// Undo (a new change), only once Notion holds it; typed words are saved on Save, Enter or leaving the field, and the
// field itself says Saved then. A change Notion refused, or someone else's newer line, the record says (Retry, or the
// newer value shown). The person's name and time zone are the page config's, shown here and changed by set-up.
// Without a Settings page (a copy that has not moved yet) each section says so in one line, and holds nothing to change.
import { NAV, SECTIONS, changed, channelName, rowOf, sectionOf, stored, valueOf } from './settings.mjs';
import { domainOf } from './record/audience.mjs';

const TIMES = Array.from({ length: 33 }, (_, i) => { const m = 6 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
/** The drawings offered for an area, by the sticker that names each (sets.mjs, PICTURES). */
const DRAWINGS = ['🧩', '📊', '🌐', '🧭', '💬', '💼', '⚡', '🚀', '🎨', '✏️', '💻', '🎯', '🛟', '👥', '📣', '🔍', '🧪', '💰', '📖', '⚙️'];
const EXAMPLES = ['Ignore #watercooler.', 'Write to Luca in Italian.', 'Leave snoozed to-dos asleep, even when there is news.'];
const city = (z) => z.split('/').slice(1).join(', ').replace(/_/g, ' ') || z;
/** What a channel line names: '#launch-room (C0123ABCD)' is shown as '#launch-room' (the run found its ID). */
const shownChannel = (v) => String(v).replace(/\s*\([A-Z0-9]+\)\s*$/, '');
const WHY = {
  reading: 'Reading your settings from Notion…',
  none: 'Your Fetch has no Settings page in Notion yet. Run /fetch:update in Claude to add it.',
  broken: 'Your Settings page in Notion has no settings block. Run /fetch:update in Claude to mend it.',
  failed: 'Your settings could not be read from Notion.',
};

export function settingsDialog({ SRC, config, data, icon, tool, face, folderFor, readyArt, esc, toast, redraw, focusSoon, hours }) {
  /** The tools a run's coverage line names (shape.mjs, runOf: `read`), by their first word: logo, name, else a sign. */
  const TOOLS = { Slack: ['slack', 'Slack', icon('hash')], Calendar: ['google-calendar', 'Google Calendar', icon('calendar')], Notes: ['', 'Meeting notes', icon('microphone')], Linear: ['linear', 'Linear'], Github: ['github', 'GitHub'], Gmail: ['gmail', 'Gmail'], Sheet: ['', 'Personal Sheet'], Jira: ['jira', 'Jira'] };
  const shut = `<ui-dialog-close><button type="button" class="k-button" data-variant="ghost" data-size="s" data-icon aria-label="Close settings">${icon('xmark')}</button></ui-dialog-close>`;
  document.body.insertAdjacentHTML('beforeend', `<ui-dialog id="settings"><ui-dialog-backdrop class="k-dialog-backdrop" hidden></ui-dialog-backdrop>
<ui-dialog-content class="k-dialog" hidden><div class="st-top"><ui-dialog-title class="k-dialog-title">Settings</ui-dialog-title>${shut}</div>
<ui-tabs class="st-tabs" orientation="vertical" default-value="${SECTIONS[0].id}"><ui-tabs-list aria-label="Settings">${NAV.map((b) => `${b.heading ? `<span class="st-nav-h" role="presentation">${b.heading}</span>` : ''}${b.sections.map((s) => `<ui-tabs-tab value="${s.id}"><button type="button">${icon(s.icon)}<span>${s.label}</span></button></ui-tabs-tab>`).join('')}`).join('')}</ui-tabs-list>
${SECTIONS.map((s) => `<ui-tabs-panel value="${s.id}"><header class="st-head"><h2>${s.label}</h2><button type="button" class="k-button" data-variant="ghost" data-size="s" data-reset="${s.id}" hidden>${icon('undo')}Use defaults</button></header><div class="st-body" data-section="${s.id}"></div></ui-tabs-panel>`).join('')}</ui-tabs></ui-dialog-content></ui-dialog>`);
  const root = document.getElementById('settings'), tabs = root.querySelector('ui-tabs');
  const now = () => SRC.settings();
  const ready = () => now().state === 'ready';
  const fact = { name: typeof config.personName === 'string' && !config.personName.startsWith('__') ? config.personName : '', timezone: typeof config.timezone === 'string' && !config.timezone.startsWith('__') ? config.timezone : '' };
  const val = (key) => (key in fact ? fact[key] : key === 'hours' ? now().hours || rowOf('hours').own : valueOf(now().values, key) ?? '');
  const body = (id) => root.querySelector(`.st-body[data-section="${id}"]`);
  const resets = () => { const off = new Set(ready() ? changed(now().values).map(sectionOf) : []); for (const b of root.querySelectorAll('[data-reset]')) b.hidden = !off.has(b.dataset.reset); };
  const took = () => { hours(now().hours); resets(); };
  // what the dialog shows was drawn from (or the person has just chosen): a change that leaves it as it is redraws nothing
  let drawn = '', acting = false;
  const sig = () => { const s = now(); return JSON.stringify([s.state, s.values, s.areas.map((a) => a.line)]); };

  /** Save one setting; "Saved" (with Undo, a new change) only once Notion holds it. */
  async function keep(key, value, { quiet = false, before = val(key), redraw = false, base, hold = false } = {}) {
    acting = true; const ask = SRC.setting(key, stored(key, value), base); acting = false;
    if (redraw) draw(); else drawn = sig(); // a press: the screen already shows the choice; an Undo: drawn now
    const r = await ask;
    if (r.ok && !quiet) said('Saved. Used from the next run', () => keep(key, before, { redraw: true }));
    if (!r.ok && !hold) draw();
    return r;
  }
  const said = (words, undo) => toast(words, { id: 'settings', action: { label: 'Undo', onAction: () => { undo(); } } });

  /* ---- the rows ---- */
  const id = (r) => `st-${r.key}`, named = (r) => `aria-labelledby="${id(r)}"${r.help ? ` aria-describedby="${id(r)}-h"` : ''}`;
  const line = (r, control, { off = false, tall = false } = {}) => `<div class="st-row"${off ? ' data-off' : ''}${tall ? ' data-tall' : ''}><div class="st-l"><span id="${id(r)}">${esc(r.label)}</span>${r.help ? `<small id="${id(r)}-h">${esc(r.help)}</small>` : ''}</div><div class="st-c">${control}</div></div>`;
  const toggles = (r, v, off) => `<ui-toggle-group class="k-toggle-group" ${named(r)} deselectable="false" value="${esc(v)}" data-set="${r.key}"${off ? ' disabled' : ''}>${r.choices.map((c) => `<ui-toggle value="${c.value}"><button type="button"><span class="k-toggle-label" data-label="${esc(c.label)}">${esc(c.label)}</span></button></ui-toggle>`).join('')}</ui-toggle-group>`;
  const cards = (r, v, art) => `<div class="st-cards" role="group" ${named(r)}>${r.choices.map((c) => `<button type="button" class="st-card" data-${r.kind === 'many' ? 'many' : 'one'}="${r.key}" data-v="${c.value}" aria-pressed="${r.kind === 'many' ? v.includes(c.value) : v === c.value}">${art(c)}<span>${esc(c.label)}</span></button>`).join('')}</div>`;
  const time = (which, v, fits) => `<ui-select class="k-select" default-value="${v}" data-time="${which}"><ui-select-trigger><button type="button" class="k-select-trigger" aria-label="${which === 'from' ? 'Work starts' : 'Work ends'}"><ui-select-value></ui-select-value>${icon('chevron-down')}</button></ui-select-trigger><ui-select-content hidden>${TIMES.filter(fits).map((t) => `<ui-select-item value="${t}">${t}<ui-select-item-indicator>${icon('check')}</ui-select-item-indicator></ui-select-item>`).join('')}</ui-select-content></ui-select>`;
  /** A field of typed words, with its own Save: it shows once the words differ, then says Saved. */
  const field = (r, v) => `<div class="k-field st-field"><input type="text" value="${esc(v)}" data-text="${r.key}" ${named(r)} autocomplete="off" enterkeyhint="done">${saveB}<p class="st-bad" role="alert"></p></div>`;
  const saveB = `<button type="button" class="k-button st-save" data-size="s" data-save><span data-a>Save</span><span data-b>${icon('check')}Saved</span></button>`;
  /** A field that holds its values as chips: type to find one or to add one, Backspace takes the last away. */
  const chips = (r, v, list, { art = () => '', make = false, label = (x) => x } = {}) => {
    const opt = (x) => `<ui-combobox-item value="${esc(x)}" label="${esc(label(x))}">${art(x)}<span>${esc(label(x))}</span><ui-combobox-item-indicator>${icon('check')}</ui-combobox-item-indicator></ui-combobox-item>`;
    return `<ui-combobox class="st-chips" multiple auto-highlight data-list="${r.key}"><ui-combobox-chips><ui-combobox-input><input type="text" placeholder="${esc(r.hint)}" ${named(r)} autocomplete="off" autocapitalize="none" spellcheck="false"></ui-combobox-input></ui-combobox-chips>
<ui-combobox-content class="k-menu" hidden><ui-combobox-list>${[...new Set([...v, ...list])].map(opt).join('')}${make ? `<ui-combobox-create>${icon('plus')}<span>Add <b data-query></b></span></ui-combobox-create>` : ''}</ui-combobox-list>${make ? '' : '<ui-combobox-empty>No one by that name in your to-dos</ui-combobox-empty>'}</ui-combobox-content>
<template><ui-combobox-chip><ui-combobox-chip-remove><button type="button">${icon('xmark')}</button></ui-combobox-chip-remove></ui-combobox-chip></template></ui-combobox>`;
  };
  const tally = (get) => { const n = {}; for (const t of data()?.items || []) for (const x of get(t)) n[x] = (n[x] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a]); };
  const DRAW = {
    text: (r, v) => line(r, field(r, v)),
    fact: (r, v) => line(r, `<span class="st-fact">${esc(r.key === 'timezone' && v ? `${city(v)} (${v})` : v)}</span>`),
    hours: (r, v) => { const [a, b] = v.split('-'); return line(r, `${time('from', a, (t) => t < b)}<span class="st-to">to</span>${time('to', b, (t) => t > a)}`); },
    on: (r, v, off) => line(r, `<ui-switch class="k-switch" ${named(r)}${v ? ' default-checked' : ''}${off ? ' disabled' : ''} data-on="${r.key}"><ui-switch-thumb></ui-switch-thumb></ui-switch>`, { off }),
    pick: (r, v, off) => (r.look === 'lines' ? line(r, cards(r, v, (c) => `<i class="st-lines" aria-hidden="true">${'<b></b>'.repeat(c.lines)}</i>`), { tall: true }) : line(r, toggles(r, v, off), { off })),
    many: (r, v) => line(r, cards(r, v, (c) => `<i class="st-tick" aria-hidden="true">${icon('check')}</i>${readyArt(c.value)}`), { tall: true }),
    people: (r, v) => line(r, chips(r, v, tally((t) => t.people || []), { art: face }), { tall: true }),
    channels: (r, v) => line(r, chips(r, v, tally((t) => (t.trail || []).map((e) => e.where).filter((w) => /^#[\w-]+$/.test(w || ''))).filter((c) => !v.some((x) => shownChannel(x) === c)), { make: true, label: shownChannel }), { tall: true }),
    names: (r, v) => line(r, chips(r, v, [], { make: true })),
    areas: areasHTML, tools: toolsHTML, words: wordsHTML,
  };
  const groups = (s) => s.groups.map((g) => `<section class="st-group">${g.label ? `<h3>${esc(g.label)}</h3>` : ''}<div class="st-box"${g.rows.length === 1 && ['areas', 'words'].includes(g.rows[0].kind) ? ' data-plain' : ''}>${g.rows.map((r) => DRAW[r.kind](r, val(r.key), !!r.needs && !val('draft_kinds').includes(r.needs))).join('')}</div></section>`).join('');

  /* ---- areas: as the Settings page holds them, shown as their folders; a press changes the drawing or the name ---- */
  const areas = () => now().areas;
  function areasHTML() {
    const D = data(); if (!D) return '';
    const n = (a) => (D.items || []).filter((t) => !t.done && (t.area === a.name || (a.was && t.area === a.was))).length;
    const list = areas().map((a) => ({ ...a, open: n(a) })).sort((a, b) => b.open - a.open);
    return `<div class="st-areas">${list.map((a) => `<ui-popover class="st-area"><ui-popover-trigger><button type="button" aria-label="${esc(a.name)}, ${a.open} open. Change"><span class="st-fold">${folderFor(a.name, a.sticker)}</span><span>${esc(a.name)}</span><small>${a.open}</small></button></ui-popover-trigger><ui-popover-content class="k-popover st-pop" side-offset="8" hidden><div class="k-field st-field"><input type="text" value="${esc(a.name)}" data-area-name="${esc(a.name)}" aria-label="Name" autocomplete="off" enterkeyhint="done">${saveB}<p class="st-bad" role="alert"></p></div><div class="st-draw" role="group" aria-label="Picture">${DRAWINGS.map((e) => `<button type="button" data-drawing="${e}" data-area="${esc(a.name)}" aria-pressed="${a.sticker === e}" aria-label="${e}">${folderFor('', e)}</button>`).join('')}</div></ui-popover-content></ui-popover>`).join('')}</div>`;
  }
  /** One area's change, to the line the screen shows it as; `undo` puts the change back as a new one. */
  async function areaChange(name, patch, words, undo) {
    const a = areas().find((x) => x.name === name); if (!a) return;
    const r = await SRC.setArea(a.line, patch);
    draw('areas');
    if (r.ok) toast(words, { id: 'settings', action: { label: 'Undo', onAction: undo } });
  }
  /* ---- tools: what the automation's last run read, from its heartbeat; its connectors in Claude are what turns one on ---- */
  function toolsHTML() {
    const run = data()?.run, read = run?.read || [];
    const rows = read.map((w) => { const [key, name, sign] = TOOLS[w] || ['', w]; return `<div class="st-row st-tool"><span class="st-sign">${tool(key) || sign || icon('inbox')}</span><span class="st-l"><span>${esc(name)}</span></span><span class="st-say">${run.missed.includes(w) ? 'Not read in full' : 'Read in the last run'}</span></div>`; }).join('');
    return `${rows}<div class="st-row st-go"><div class="st-l"><span>Add or remove tools</span><small>In your Fetch task: Edit, Advanced settings, Connectors</small></div><a class="k-button" data-variant="secondary" data-size="s" href="https://claude.ai/code" target="_blank" rel="noopener noreferrer">Open Claude${icon('arrow-up-right')}</a></div>`;
  }
  function wordsHTML(r, v) {
    return `<p class="st-lead" id="st-instructions-h">Tell Fetch what to read, how to sort and how to write. It never sends anything.</p><div class="k-field st-field st-words"><textarea rows="8" data-words aria-label="Instructions" aria-describedby="st-instructions-h" placeholder="${esc(EXAMPLES.join('\n'))}">${esc(v)}</textarea>${saveB}<p class="st-bad" role="alert"></p></div>`;
  }
  /* ---- Sending (docs/adr/0020): the owner's choice, kept on this device and in the page's own database, never on the
     Settings page in Notion (a line there is ignored) and never filled in from the record. Off holds here at once. ---- */
  const MODES = [['off', 'Off'], ['inside', 'Inside only'], ['everyone', 'Everyone']];
  const NOT_KEPT = { elsewhere: 'Off here. Your other devices could not be told: turn it off there too.', device: 'This device couldn’t keep your choice. Sending stays off here.', failed: 'Couldn’t save. Nothing was turned on.', unavailable: 'This page can’t keep a choice here. Sending stays off.' };
  let sendingAgain = 0;
  const NO_DOMAIN = { inside: 'Add your company’s domain to send email.', everyone: 'Add your company’s domain to email colleagues in one press.' };
  const HELP = { off: 'Inside only is a good start.', inside: 'Colleagues in one press. Save draft for everyone else.', everyone: 'Colleagues in one press. Everyone else after a review.' };
  function sendingHTML() {
    const c = SRC.sending?.(); if (!c) return '';
    const tools = Object.values(c.tools || {}), wait = !c.known || tools.includes(undefined);
    if (wait) { clearTimeout(sendingAgain); sendingAgain = setTimeout(drawSending, 400); } // still reading: drawn again once it knows
    const head = '<section class="st-group" data-sending><h3>Sending</h3><div class="st-box">';
    if (!wait && !tools.some(Boolean)) return `${head}<p class="st-row st-lead">To send from here, tell Claude “allow sending”.</p></div></section>`;
    // one help line, for the choice as it stands
    const help = (!c.domains.length && NO_DOMAIN[c.mode]) || HELP[c.mode] || HELP.off;
    const mode = { key: 'send_mode', label: 'Send from Fetch', help }, domains = { key: 'send_domains', label: 'Company domains' };
    const picks = `<ui-toggle-group class="k-toggle-group" ${named(mode)} deselectable="false" value="${c.mode}" data-send-mode${wait ? ' disabled' : ''}>${MODES.map(([v, label]) => `<ui-toggle value="${v}"><button type="button"><span class="k-toggle-label" data-label="${esc(label)}">${esc(label)}</span></button></ui-toggle>`).join('')}</ui-toggle-group>`;
    const chipsOf = `<div class="k-field st-field"><ui-combobox class="st-chips" multiple data-domains><ui-combobox-chips><ui-combobox-input><input type="text" placeholder="Add a domain" ${named(domains)} autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url"></ui-combobox-input></ui-combobox-chips>
<ui-combobox-content class="k-menu" hidden><ui-combobox-list>${c.domains.map((d) => `<ui-combobox-item value="${esc(d)}" label="${esc(d)}"><span>${esc(d)}</span><ui-combobox-item-indicator>${icon('check')}</ui-combobox-item-indicator></ui-combobox-item>`).join('')}<ui-combobox-create>${icon('plus')}<span>Add <b data-query></b></span></ui-combobox-create></ui-combobox-list></ui-combobox-content>
<template><ui-combobox-chip><ui-combobox-chip-remove><button type="button">${icon('xmark')}</button></ui-combobox-chip-remove></ui-combobox-chip></template></ui-combobox><p class="st-bad" role="alert"></p></div>`;
    return `${head}${line(mode, picks, { off: wait })}${line(domains, chipsOf, { tall: true })}</div></section>`;
  }
  function domainsValue() { const c = root.querySelector('ui-combobox[data-domains]'); if (c && !c.ready) { c.ready = true; c.value = [...(SRC.sending?.().domains || [])]; } }
  /** The group drawn again; the focus stays where it was (the domains' field, or the choice now made). */
  function drawSending() {
    const g = root.querySelector('[data-sending]'); if (!g || !root.open) return;
    const a = document.activeElement, inField = !!a?.closest?.('[data-domains]') && a.matches('input'), onMode = !!a?.closest?.('[data-send-mode]'), typed = inField ? a.value : '', bad = g.querySelector('[data-domains] ~ .st-bad, .st-bad')?.textContent || '';
    const t = document.createElement('template'); t.innerHTML = sendingHTML(); g.replaceWith(t.content); domainsValue();
    const now = root.querySelector('[data-sending]');
    if (inField) { const i = now.querySelector('[data-domains] input'); if (i) { i.value = typed; i.focus(); } const b = now.querySelector('.st-bad'); if (b) b.textContent = bad; }
    else if (onMode) now.querySelector(`[data-send-mode] ui-toggle[value="${SRC.sending().mode}"] button`)?.focus();
  }
  const refusal = (got) => (got.refused === 'personal' ? 'That’s a personal mail domain. Add your company’s.' : got.refused ? 'Enter a domain, like example.com.' : '');
  /** A refused domain: the words stay in the field to be put right, the list put away so the reason under it shows. */
  function keepTyped(c, typed) { c.open = false; requestAnimationFrame(() => { c.query = typed; const i = c.querySelector('input'); if (i) { i.value = typed; i.focus(); } c.open = false; }); }
  // Enter on a domain Fetch cannot take is stopped before the field takes it in
  root.addEventListener('keydown', (e) => {
    const i = e.target; if (e.key !== 'Enter' || e.isComposing || !i.matches?.('[data-domains] input') || !i.value.trim()) return;
    const got = domainOf(i.value); if (!got.refused) return;
    e.preventDefault(); e.stopImmediatePropagation();
    i.closest('.st-field').querySelector('.st-bad').textContent = refusal(got); keepTyped(i.closest('ui-combobox'), i.value);
  }, true);
  /** The choice saved: Saved only once it holds here and in the database; else what holds, plainly. */
  async function keepSending(next) {
    const r = await SRC.setSending(next);
    toast(r?.ok ? 'Saved' : NOT_KEPT[r?.why] || NOT_KEPT.failed, { id: 'settings', ...(r?.ok ? {} : { tone: 'error' }) });
    drawSending();
  }
  /** Why there is nothing here to change yet, in one line (and Try again when the read failed). */
  const why = () => { const s = now().state; return `<p class="st-lead st-why" role="status">${esc(WHY[s])}${s === 'failed' ? ` <button type="button" class="k-button" data-variant="ghost" data-size="s" data-reread>Try again</button>` : ''}</p>`; };
  /** A field the person is typing in, with words not saved yet or being saved: a redraw waits for it. */
  const typing = () => { const el = document.activeElement; return !!(el && root.contains(el) && ['dirty', 'saving'].includes(el.closest('.st-field')?.dataset.state)); };
  function draw(only) {
    if (!data() || typing()) return;
    for (const s of SECTIONS) if (!only || s.id === only) body(s.id).innerHTML = (ready() ? groups(s) : why()) + (s.id === 'drafts' ? sendingHTML() : '');
    for (const c of root.querySelectorAll('ui-combobox[data-list]')) if (!c.ready) { c.ready = true; c.value = val(c.dataset.list); faces(c); }
    domainsValue();
    resets(); drawn = sig();
  }
  /** A person's chip starts with their face, once UI SDK has drawn it. */
  function faces(c) {
    if (c.dataset.list !== 'key_people') return;
    const add = () => { for (const chip of c.querySelectorAll('ui-combobox-chip')) if (!chip.querySelector('.k-avatar')) chip.insertAdjacentHTML('afterbegin', face(chip.dataset.value || chip.textContent.trim())); };
    new MutationObserver(add).observe(c.querySelector('ui-combobox-chips'), { childList: true }); add();
  }

  /* ---- typed words: kept on Save, Enter or leaving the field; Escape puts the old ones back ---- */
  const WORDS = '[data-text],[data-words],[data-area-name]';
  const boxOf = (el) => el.closest('.st-field'), tell = (el, words) => { const p = boxOf(el).querySelector('.st-bad'); if (p) p.textContent = words; el.toggleAttribute('aria-invalid', false); if (words) el.setAttribute('aria-invalid', 'true'); };
  const clean = (el) => ('words' in el.dataset ? el.value.trim() : el.value.replace(/\s+/g, ' ').trim());
  /** What is wrong with the words, said as what to do; '' when they can be kept. */
  function wrong(el, v) {
    if ('words' in el.dataset) return '';
    if (!v) return el.dataset.text ? `Enter your ${rowOf(el.dataset.text).label.toLowerCase()}` : 'Enter a name';
    if (el.dataset.areaName && v !== el.dataset.areaName && areas().some((a) => a.name === v)) return 'You already have an area with this name';
    return '';
  }
  async function save(el) {
    const v = clean(el), box = boxOf(el);
    if (v === el.defaultValue.trim()) { el.value = el.defaultValue; tell(el, ''); delete box.dataset.state; return; }
    const bad = wrong(el, v); tell(el, bad); if (bad) return;
    if (el.dataset.areaName) { delete box.dataset.state; return renameArea(el.dataset.areaName, v); }
    const key = el.dataset.text || 'instructions';
    el.value = v; box.dataset.state = 'saving'; box.sending = v;
    // decided from the line shown when the typing began (`from`): a read since may have brought a newer one
    const r = await keep(key, v, { quiet: true, base: box.from, hold: true });
    if (box.sending !== v) return; // a later Save of this field speaks for it
    if (r.why === 'conflict') {
      // the newer line is kept in Notion, the typed words in the field: Escape shows the newer ones, Save keeps these
      el.defaultValue = String(val(key)); box.from = SRC.settingLine(key); box.dataset.state = 'dirty';
      return tell(el, 'This changed in Notion while you typed. Escape shows the newer words; Save keeps yours.');
    }
    if (!r.ok) { delete box.dataset.state; delete box.from; return draw(); }
    // Saved is for the words sent: words typed on meanwhile are still to be saved
    el.defaultValue = v; box.from = SRC.settingLine(key);
    if (clean(el) !== v) { box.dataset.state = 'dirty'; return; }
    delete box.from; box.dataset.state = 'saved'; clearTimeout(box.t); box.t = setTimeout(() => { if (box.dataset.state === 'saved') delete box.dataset.state; }, 1800);
  }
  function renameArea(was, name) {
    const n = (data()?.items || []).filter((t) => !t.done && t.area === was).length;
    areaChange(was, { name }, n ? `Renamed. The next run moves its ${n} to-do${n === 1 ? '' : 's'}` : 'Renamed', () => areaChange(name, { name: was }, 'Name put back', () => {}));
  }
  root.addEventListener('input', (e) => {
    const el = e.target; if (!el.matches(WORDS)) return;
    const box = boxOf(el); tell(el, '');
    // the line the words were begun from, for the save to be decided from (a read may bring a newer one meanwhile)
    if (!('from' in box) && !el.dataset.areaName) box.from = SRC.settingLine(el.dataset.text || 'instructions');
    if (clean(el) === el.defaultValue.trim()) { if (box.dataset.state !== 'saving') delete box.from; delete box.dataset.state; } else box.dataset.state = 'dirty';
  });
  root.addEventListener('keydown', (e) => {
    const el = e.target; if (!el.matches?.(WORDS) || e.isComposing) return;
    if (e.key === 'Enter' && (!('words' in el.dataset) || e.metaKey || e.ctrlKey)) { e.preventDefault(); save(el); }
    else if (e.key === 'Escape' && boxOf(el).dataset.state === 'dirty') { e.preventDefault(); e.stopPropagation(); el.value = el.defaultValue; tell(el, ''); delete boxOf(el).dataset.state; delete boxOf(el).from; }
  }, true);
  root.addEventListener('focusout', (e) => { const box = e.target.closest?.('.st-field'); if (box?.dataset.state === 'dirty' && !box.contains(e.relatedTarget)) save(box.querySelector(WORDS)); });

  /* ---- what a press or a choice does ---- */
  root.addEventListener('valuechange', (e) => {
    const t = e.target, d = t.dataset || {};
    if ('sendMode' in d) { const v = [].concat(e.detail.value)[0], c = SRC.sending(); if (v && v !== c.mode) keepSending({ mode: v, domains: c.domains }); return; }
    if ('domains' in d) { const v = [...(e.detail.value || [])], c = SRC.sending(); if (String(v) !== String(c.domains)) keepSending({ mode: c.mode, domains: v }); return; }
    if (d.set) { const v = [].concat(e.detail.value)[0]; if (v && v !== val(d.set)) keep(d.set, v); }
    else if (d.time) { const was = val('hours'), next = was.split('-'); next[d.time === 'from' ? 0 : 1] = e.detail.value; if (next.join('-') !== was) { keep('hours', next.join('-'), { before: was }).then(() => { redraw(); setTimeout(() => { draw('you'); focusSoon(`#settings [data-time="${d.time}"] button`); }, 160); }); } }
    else if (d.list) { const v = e.detail.value || []; if (String(v) !== String(val(d.list))) keep(d.list, [...v]); }
  }, true);
  root.addEventListener('querychange', (e) => { const c = e.target; if (!c.dataset?.list && !('domains' in (c.dataset || {}))) return; const q = e.detail.value.trim(); for (const b of c.querySelectorAll('[data-query]')) b.textContent = rowOf(c.dataset.list)?.kind === 'channels' ? channelName(q) || q : q; }, true);
  root.addEventListener('create', (e) => {
    const c = e.target.closest('ui-combobox');
    if (c && 'domains' in c.dataset) { // a company domain, as the owner types it: one Fetch cannot take is said why, and not added
      const got = domainOf(e.detail.value), bad = c.closest('.st-field').querySelector('.st-bad');
      bad.textContent = refusal(got);
      if (got.refused) { keepTyped(c, e.detail.value); return; }
      if (c.value.includes(got.domain)) { c.query = ''; return; }
      e.target.insertAdjacentHTML('beforebegin', `<ui-combobox-item value="${esc(got.domain)}" label="${esc(got.domain)}"><span>${esc(got.domain)}</span><ui-combobox-item-indicator>${icon('check')}</ui-combobox-item-indicator></ui-combobox-item>`);
      c.value = [...c.value, got.domain]; c.query = ''; keepSending({ mode: SRC.sending().mode, domains: [...c.value] });
      return;
    }
    if (!c?.dataset.list) return;
    const r = rowOf(c.dataset.list), v = r.kind === 'channels' ? channelName(e.detail.value) : e.detail.value.trim(); if (!v || c.value.includes(v)) return;
    if (![...c.querySelectorAll('ui-combobox-item')].some((i) => i.getAttribute('value') === v)) e.target.insertAdjacentHTML('beforebegin', `<ui-combobox-item value="${esc(v)}" label="${esc(v)}"><span>${esc(v)}</span><ui-combobox-item-indicator>${icon('check')}</ui-combobox-item-indicator></ui-combobox-item>`);
    c.value = [...c.value, v]; c.query = ''; keep(r.key, [...c.value]);
  }, true);
  root.addEventListener('checkedchange', (e) => { const k = e.target.dataset?.on; if (k) keep(k, !!e.detail.value); }, true);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('save' in d) save(boxOf(b).querySelector(WORDS));
    else if ('reread' in d) { SRC.readSettings(); draw(); }
    else if (d.one) { if (d.v !== val(d.one)) { keep(d.one, d.v); press(b); } }
    else if (d.many) { const v = val(d.many), next = v.includes(d.v) ? v.filter((x) => x !== d.v) : [...v, d.v]; keep(d.many, next, { before: v }); press(b, d.v, next); }
    else if (d.drawing) { const was = areas().find((a) => a.name === d.area)?.sticker; areaChange(d.area, { sticker: d.drawing }, 'Picture changed', () => areaChange(d.area, { sticker: was }, 'Picture put back', () => {})); }
    else if (d.reset) reset(d.reset);
  });
  /** Use defaults: each setting of the section that differs is saved back to Fetch's own, a line each. */
  async function reset(section) {
    const keys = changed(now().values).filter((k) => sectionOf(k) === section), before = Object.fromEntries(keys.map((k) => [k, val(k)]));
    const done = await Promise.all(keys.map((k) => keep(k, rowOf(k).own, { quiet: true })));
    draw(section); redraw();
    if (done.every((r) => r.ok)) said('Back to Fetch’s defaults', () => { for (const k of keys) keep(k, before[k], { quiet: true, redraw: true }); });
    focusSoon(`#settings ui-tabs-tab[value="${section}"] button`);
  }
  /** A pressed card changes where it stands, so its look can move; what depends on it (Nudge after) is drawn again. */
  function press(b, many, next) {
    if (!many) { for (const x of b.parentElement.children) x.setAttribute('aria-pressed', String(x === b)); return; }
    b.setAttribute('aria-pressed', String(next.includes(many)));
    for (const s of SECTIONS) for (const g of s.groups) for (const r of g.rows) if (r.needs === many) {
      const row = document.getElementById(id(r)).closest('.st-row'), t = document.createElement('template');
      t.innerHTML = DRAW[r.kind](r, val(r.key), !next.includes(many)); row.replaceWith(t.content);
    }
  }
  const wide = matchMedia('(min-width: 641px)'), turn = () => tabs.setAttribute('orientation', wide.matches ? 'vertical' : 'horizontal');
  wide.addEventListener('change', turn); turn();
  return {
    open(section = SECTIONS[0].id) { for (const c of root.querySelectorAll('ui-combobox')) c.ready = false; draw(); tabs.value = section; root.open = true; },
    took,
    /** The Settings page changed (read, saved, or a change not saved): drawn again when open, unless the person is typing. */
    changed() { took(); if (root.open && !acting && sig() !== drawn) draw(); },
  };
}
