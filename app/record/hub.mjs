// THE HUB. The owner's Settings as their hub page in Notion holds them, read and changed from the page (the Settings
// view). openRecord (index.mjs) builds it over its own connector call and hands it to the page as `settings`:
//   read()            → { id, url, md, text, data }: the hub's markdown, its Settings block and the data in it; it
//                     fails with { title, text }, what went wrong in plain words
//   url()             the hub's link, or null while the page does not know where it is
//   save(op, tell)    makes one edit (settings.mjs, apply) on the hub, one at a time, and tells the page how it went
// The hub is where the owner's Settings are changed (adr/0019): the scheduled run reads them from here at its start.
// Saving follows the record's rule, Notion is the truth (adr/0010): the block is read just before the write and the
// edit is worked out on what Notion holds, never on the page's copy: the edit says what the person saw and what they
// want, and where the hub holds neither, somebody else changed it and nothing is written. It goes as exact old → new text
// (notion-update-page, update_content), read back, and "saved" is told only when the hub holds it. A write refused or
// not answered is read back after a while; if the hub does not hold the edit, the page is told what it does hold and
// gets a Retry, which reads first and writes only what is missing. Every edit is a value to hold, never a step to
// repeat, so a write that lands late and a Retry cannot make it twice.
//   tell({ phase, … }): 'saving'; 'checking' (a write did not answer: looking whether it landed);
//   'saved' (the hub holds it: `now`, what it holds, and `undo`, the edit that puts back what this write replaced, null
//   when the hub held the value already and nothing was written); 'moot' (the edit does not fit the hub, and nothing
//   was written or somebody changed it since: `why` and `held` as apply gives them, `now`); 'open' (not finished: `err`
//   in plain words, `now` when the hub was read, and `retry`)
import { apply, blockOf, editsOf, holds, inverse, read as readBlock } from './settings.mjs';
import { dsUrl } from './shape.mjs';

const SETTLE = 30e3; // after a write that did not answer, how long before the hub is read to see whether it landed
const LOOK = { tries: 5, every: 4e3 }; // a hub read just after a write may not show it yet: it is read again
const err = (code, message) => Object.assign(new Error(message), { code });
const LOOK_AT_IT = 'Open your hub in Notion and look at the Settings block, or run /fetch:setup.';
/** What this module finds wrong itself: what to do about it. */
const FIX = { no_hub: 'Run /fetch:update in Claude Code: it finds your hub and keeps your page in step.', hub_trashed: 'Restore it in Notion, then try again.', no_settings: LOOK_AT_IT, settings_unreadable: LOOK_AT_IT };
/** A page's id in a Notion link or id (with or without dashes), or null. */
export function idOf(v) {
  const s = String(v ?? '').replace(/-/g, ''), m = /([0-9a-f]{32})(?![0-9a-f])/i.exec(s);
  return m ? m[1].toLowerCase() : null;
}
const textOf = (res) => {
  const p = res?.payload ?? res;
  if (typeof p?.text === 'string') return p.text;
  const c = res?.content?.[0]?.text;
  if (typeof c === 'string') { try { const j = JSON.parse(c); if (typeof j?.text === 'string') return j.text; } catch { /* plain text */ } return c; }
  return typeof p === 'string' ? p : '';
};
/** A fetched page's body: what its <content> holds, or what follows its properties. */
const contentOf = (text) => /<content>\n?([\s\S]*?)\n?<\/content>/.exec(text)?.[1] ?? text.split('</properties>').pop();
/** The pages a fetched data source names as above it, nearest first: where the hub is for a page whose config has
 * no link to it (a page set up before the link was kept). */
function parentsOf(text, self) {
  const out = [], add = (v) => { const id = idOf(v); if (id && id !== self && !out.includes(id)) out.push(id); };
  for (const m of text.matchAll(/<parent-page\b[^>]*\burl="([^"]+)"/g)) add(m[1]);
  const path = /<ancestor-path>([\s\S]*?)<\/ancestor-path>/.exec(text)?.[1];
  if (path) [...path.matchAll(/url="([^"]+)"/g)].reverse().forEach((m) => add(m[1]));
  for (const m of text.matchAll(/"parent"\s*:\s*\{[^}]*"page_id"\s*:\s*"([^"]+)"/g)) add(m[1]);
  return out.slice(0, 3);
}

/** The hub over `call(tool, input, { write })` (index.mjs's connector call), for the page's `config`. `trouble(e)`: a
 * connector failure in words (index.mjs). */
export function openHub({ call, config, sleep, trouble }) {
  let hub = idOf(config.hubPageUrl);
  const link = (id) => `https://www.notion.so/${id}`;
  /** Why a read failed, as a title and what to do about it. */
  function readWords(e) {
    if (FIX[e?.code]) return { title: e.message, text: FIX[e.code] };
    const t = trouble(e);
    return t.scene === 'door' ? { title: t.title, text: t.text } : { title: 'Notion did not give your Settings', text: e?.code === 'timeout' ? 'It did not answer in time.' : 'It may be a moment.' };
  }
  /** Why a save is not finished, in a sentence or two. */
  function saveWords(e) {
    if (FIX[e?.code]) return `${e.message}. ${FIX[e.code]}`;
    if (e?.code === 'not_held') return 'Notion does not show the change yet.';
    if (e?.code === 'timeout') return 'Notion did not answer in time.';
    const t = trouble(e);
    return t.scene === 'door' ? t.text : `${t.title}.`;
  }
  const fetchText = async (id) => textOf(await call('fetch', { id }));
  async function at(id) {
    const text = await fetchText(id), md = contentOf(text), block = blockOf(md);
    if (/<page\b[^>]*\sdeleted[\s>]/.test(text)) throw err('hub_trashed', 'Your hub page is in Notion’s trash');
    if (!block) throw err('no_settings', 'Your hub page holds no Settings block');
    let data;
    try { data = readBlock(block.text); } catch (e) { throw err('settings_unreadable', `Your Settings could not be read: ${e.message.replace(/^Settings: /, '')}`); }
    return { id, url: link(id), md, text: block.text, data };
  }
  /** The hub's id: from the config, else the page above the to-dos' database that holds a Settings block. */
  async function find() {
    if (hub) return at(hub);
    const ds = String(config.todosDsId || '');
    const tries = parentsOf(await fetchText(dsUrl(ds)), idOf(ds));
    let failed = null;
    for (const id of tries) {
      try { const r = await at(id); hub = id; return r; }
      catch (e) { if (e?.code === 'settings_unreadable') { hub = id; throw e; } if (!FIX[e?.code]) failed ??= e; } // a page with no Settings is not the hub
    }
    throw failed || err('no_hub', 'The page could not find your hub in Notion');
  }
  const read = () => find().catch((e) => { throw Object.assign(err(e?.code, e?.message), readWords(e)); });
  /** Read the hub until it holds `op`, the edit no longer fits it, or the tries run out: { now, done } or { now, moot }. */
  async function back(op, tries = LOOK.tries) {
    let now = null;
    for (let i = 0; i < tries; i++) {
      if (i) await sleep(LOOK.every);
      now = await find();
      if (holds(now.text, op)) return { now, done: true };
      const r = apply(now.text, op);
      if (r.moot) return { now, moot: r };
    }
    return { now };
  }
  async function run(op, tell) {
    const open = (e, now) => tell({ phase: 'open', err: saveWords(e), now, retry: () => save(op, tell) });
    const moot = (r, now) => tell({ phase: 'moot', why: r.moot, held: r.held, now });
    tell({ phase: 'saving' });
    let now;
    try { now = await find(); } catch (e) { return open(e); }
    const out = apply(now.text, op);
    if (out.moot) return moot(out, now);
    if (out.text === now.text) return tell({ phase: 'saved', now, undo: null });
    let edits;
    try { edits = editsOf(now.md, now.text, out.text); } catch { return moot({ moot: 'unsafe' }, now); }
    let failed = null;
    try { await call('notion-update-page', { page_id: now.id, command: 'update_content', content_updates: edits }, { write: true }); }
    catch (e) {
      failed = e;
      if (e?.uncertain) { tell({ phase: 'checking' }); await sleep(SETTLE); }
    }
    const refused = failed && !failed.uncertain;
    let seen;
    try { seen = await back(op, refused ? 1 : LOOK.tries); } catch (e) { return open(e); }
    // refused and there all the same: somebody else wrote it, so it is not this page's to undo
    if (seen.done) return tell({ phase: 'saved', now: seen.now, late: !!failed, undo: refused ? null : inverse(now.text, op) });
    if (seen.moot) return moot(seen.moot, seen.now);
    return open(failed || err('not_held'), seen.now);
  }
  let queue = Promise.resolve();
  function save(op, tell) {
    queue = queue.catch(() => {}).then(() => run(op, tell)).catch((e) => tell({ phase: 'open', err: saveWords(e), retry: () => save(op, tell) }));
    return queue;
  }
  const url = () => (hub ? link(hub) : null);
  return { read, save, url };
}
