// THE HUB. The owner's Settings as their hub page in Notion holds them, read and changed from the page (the Settings
// view). openRecord (index.mjs) builds it over its own connector call and hands it to the page as `settings`:
//   read()            → { id, url, md, text, data }: the hub's markdown, its Settings block and the data in it
//   save(op, tell)    makes one edit (settings.mjs, apply) on the hub, one at a time, and tells the page how it went
// The hub is where the owner's Settings are changed (adr/0019): the scheduled run reads them from here at its start.
// Saving follows the record's rule, Notion is the truth (adr/0010): the block is read just before the write and the
// edit is worked out on what Notion holds, never on the page's copy; it is written as exact old → new text
// (notion-update-page, update_content), read back, and "saved" is told only when the hub holds it. A write refused or
// not answered is read back after a while; if the hub does not hold the edit, the page is told what it does hold and
// gets a Retry, which reads first and writes only what is missing. Every edit is a value to hold, never a step to
// repeat, so a write that lands late and a Retry cannot make it twice.
//   tell({ phase, now?, err?, why?, retry? }): 'saving'; 'checking' (a write did not answer: looking whether it landed);
//   'saved' (the hub holds it; `now` is what it holds); 'moot' (the edit no longer fits the hub: `why`, and `now`);
//   'open' (not finished: `err`, `now` when the hub was read, and `retry`)
import { apply, blockOf, editsOf, holds, read as readBlock } from './settings.mjs';
import { dsUrl } from './shape.mjs';

const SETTLE = 30e3; // after a write that did not answer, how long before the hub is read to see whether it landed
const LOOK = { tries: 5, every: 4e3 }; // a hub read just after a write may not show it yet: it is read again
const err = (code, message) => Object.assign(new Error(message), { code });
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

/** The hub over `call(tool, input, { write })` (index.mjs's connector call), for the page's `config`. */
export function openHub({ call, config, sleep }) {
  let hub = idOf(config.hubPageUrl);
  const fetchText = async (id) => textOf(await call('fetch', { id }));
  async function at(id) {
    const text = await fetchText(id), md = contentOf(text), block = blockOf(md);
    if (/<page\b[^>]*\sdeleted[\s>]/.test(text)) throw err('no_hub', 'Your hub page is in Notion’s trash');
    if (!block) throw err('no_settings', 'Your hub page holds no Settings block');
    let data;
    try { data = readBlock(block.text); } catch (e) { throw err('settings_unreadable', `Your Settings could not be read: ${e.message.replace(/^Settings: /, '')}`); }
    return { id, url: `https://www.notion.so/${id}`, md, text: block.text, data };
  }
  /** The hub's id: from the config, else the page above the to-dos' database that holds a Settings block. */
  async function find() {
    if (hub) return at(hub);
    const ds = String(config.todosDsId || '');
    const tries = parentsOf(await fetchText(dsUrl(ds)), idOf(ds));
    for (const id of tries) { try { const r = await at(id); hub = id; return r; } catch { /* not the hub */ } }
    throw err('no_hub', 'The page could not find your hub in Notion');
  }
  const read = () => find();
  /** Read the hub until it holds `op`, it no longer fits, or the tries run out: { now, held, why }. */
  async function back(op, tries = LOOK.tries) {
    let now = null;
    for (let i = 0; i < tries; i++) {
      if (i) await sleep(LOOK.every);
      now = await read();
      if (holds(now.text, op)) return { now, held: true };
      const r = apply(now.text, op);
      if (r.moot) return { now, why: r.moot };
    }
    return { now, held: false };
  }
  async function run(op, tell) {
    const retry = () => save(op, tell);
    tell({ phase: 'saving' });
    let now;
    try { now = await read(); } catch (e) { return tell({ phase: 'open', err: e, retry }); }
    const out = apply(now.text, op);
    if (out.moot) return tell({ phase: 'moot', why: out.moot, now });
    if (out.text === now.text) return tell({ phase: 'saved', now });
    let edits;
    try { edits = editsOf(now.md, now.text, out.text); } catch (e) { return tell({ phase: 'open', err: e, now, retry }); }
    let failed = null;
    try { await call('notion-update-page', { page_id: now.id, command: 'update_content', content_updates: edits }, { write: true }); }
    catch (e) {
      failed = e;
      if (e?.uncertain) { tell({ phase: 'checking', err: e }); await sleep(SETTLE); }
    }
    let seen;
    try { seen = await back(op, failed && !failed.uncertain ? 1 : LOOK.tries); } catch (e) { return tell({ phase: 'open', err: e, retry }); }
    if (seen.held) return tell({ phase: 'saved', now: seen.now, late: !!failed });
    if (seen.why) return tell({ phase: 'moot', why: seen.why, now: seen.now });
    return tell({ phase: 'open', err: failed || err('not_held', 'Notion does not hold the change yet'), now: seen.now, retry });
  }
  let queue = Promise.resolve();
  function save(op, tell) {
    queue = queue.then(() => run(op, tell)).catch((e) => tell({ phase: 'open', err: e, retry: () => save(op, tell) }));
    return queue;
  }
  return { read, save };
}
