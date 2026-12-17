// WHO A MESSAGE REACHES. The owner's choice for sending, and whether a prepared message stays inside the company, as
// the page can check it itself (docs/adr/0020-the-page-sends-on-the-owners-press.md). The scheduled agent writes every
// draft's route and its `outside` mark from what strangers wrote, so nothing it writes can make a message inside: an
// email by its addresses against the domains the owner confirmed, a Slack message by the page's own reads of the
// person's conversations and of the colleague a DM goes to. Pure, and never throws. Its interface:
//   policyOf(raw)                    → { mode: 'off' | 'inside' | 'everyone', domains }: anything odd is off, a bad domain dropped
//   narrower(a, b)                   → the lower mode, and only the domains in both
//   domainOf(text)                   → { domain } | { refused: 'personal' | 'invalid' }
//   readSlack(route, ask)            → the evidence for a Slack conversation, or null (unknown); `ask(tool, input)` gives
//                                      the text of the connector's answer for 'list' (slack_list_user_channels) or
//                                      'profile' (slack_read_user_profile), or null
//   answerText(res), channelsOf(text), entryOf(text, id), profileOf(text, user)  the connector's answers, read strictly
//   audienceOf(route, domains, conv) → 'inside' | 'outside' | 'unknown'
//   plainOf(route, text)             → { ok: true } | { refused }: words that would not read there as on the card

const MODES = ['off', 'inside', 'everyone'];
const rank = (m) => MODES.indexOf(m);
export const OFF = Object.freeze({ mode: 'off', domains: Object.freeze([]) });

/** The choice as stored (this device's storage or the page's database): its mode, else off, and the domains that read
 * as company domains, once each. */
export function policyOf(raw) {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { mode: 'off', domains: [] };
    const mode = typeof raw.mode === 'string' && MODES.includes(raw.mode) ? raw.mode : 'off';
    const domains = Array.isArray(raw.domains) ? [...new Set(raw.domains.map((d) => domainOf(d).domain).filter(Boolean))] : [];
    return { mode, domains };
  } catch { return { mode: 'off', domains: [] }; }
}
/** The narrower of two choices: what both allow. */
export function narrower(a, b) {
  const x = policyOf(a), y = policyOf(b);
  return { mode: MODES[Math.min(rank(x.mode), rank(y.mode))], domains: x.domains.filter((d) => y.domains.includes(d)) };
}

// Mail anyone can sign up for: never a company's. Matched by the name just left of the public suffix (gmail in
// gmail.com, hotmail in hotmail.co.uk), and the few whole names that are too short to match by.
// Names that are common words (duck, mailbox, free, orange, web) count only as the whole domain.
const PERSONAL = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|rocketmail|icloud|aol|gmx|yandex|protonmail|proton|zoho|fastmail|tutanota|tuta|hey|mail|qq|163|126|posteo|naver|t-online|comcast|googlegroups|onmicrosoft|btinternet)$/;
const PERSONAL_WHOLE = ['me.com', 'mac.com', 'pm.me', 'web.de', 'mail.ru', 'inbox.lv', 'duck.com', 'mailbox.org', 'free.fr', 'orange.fr'];
// A two-part public suffix (co.uk, com.au): a country code under a generic word. Confirming one would take in everyone.
const SECOND = /^(co|com|org|net|gov|ac|edu|ne|or|ltd|plc|me|gen|nom|sch|mil|go|gob)$/;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** A domain the owner may confirm as their company's: trimmed, lower-case, with or without a leading @, plain ASCII,
 * at least one dot, not a public suffix alone, not personal mail. */
export function domainOf(text) {
  if (typeof text !== 'string') return { refused: 'invalid' };
  const d = text.trim().toLowerCase().replace(/^@/, '');
  if (!d || d.length > 253 || !/^[\x21-\x7e]+$/.test(d)) return { refused: 'invalid' };
  const parts = d.split('.');
  if (parts.length < 2 || !parts.every((p) => LABEL.test(p)) || !/^[a-z]{2,}$/.test(parts.at(-1))) return { refused: 'invalid' };
  const suffix2 = parts.length >= 2 && parts.at(-1).length === 2 && SECOND.test(parts.at(-2));
  if (suffix2 && parts.length === 2) return { refused: 'invalid' };
  const name = parts.at(suffix2 ? -3 : -2), whole = parts.slice(suffix2 ? -3 : -2).join('.');
  if (PERSONAL.test(name) || PERSONAL_WHOLE.includes(whole)) return { refused: 'personal' };
  return { domain: d };
}

/* ---------- Slack: what the person's own conversation lists and a colleague's profile say ---------- */
// The Slack connector answers in text, {"result": "<text>"}, never in structured fields. Its lists of the person's
// conversations hold free text any member writes (a channel's topic and purpose), and a profile holds the colleague's
// own (display name, title, status), so each is read strictly: a shape not met exactly is no answer, an ID must appear
// once in the whole answer, a profile's label once at the start of a line. Membership of a channel rests on the
// ids_only list alone, which holds no free text.
//   channel  { id, name, shared }                                  (shared: in Slack Connect)
//   DM       { id, name, shared, user, domain, guest, bot }       (domain: the colleague's email's, null without one)
//   group    { id, name: null, shared }                            (who is in it is not read)
//   any      { id, mismatch: true }                                (complete lists do not hold this ID under that name)

/** The text of a connector's answer: `result` in its payload or structured content. Null for anything else. */
export function answerText(res) {
  const r = (res?.structuredContent && typeof res.structuredContent === 'object' ? res.structuredContent : res?.payload)?.result;
  return typeof r === 'string' ? r : null;
}
const HEAD = /^## My Channels \(showing \d+(?: of \d+ total|, more results available)\)$/;
const EMPTY = [/^You are not a member of any channels starting with '[^'\n]*'\.$/, /^You are not a member of any channels matching your criteria\.$/];
const SLACK_ID = /^[CDG][A-Z0-9]{8,}$/, USER_ID = /^[UW][A-Z0-9]{6,}$/;
/** An answer's lines without its trailing blank ones, and its cursor when it says there is more (its last two lines:
 * `---` and the Pagination line). Null when the Pagination line is anywhere else, or odd. */
function pagesOf(text) {
  const lines = String(text).replace(/\r/g, '').split('\n');
  while (lines.length && lines.at(-1) === '') lines.pop();
  const at = lines.findIndex((l) => l.startsWith('Pagination:'));
  if (at === -1) return { lines, cursor: null };
  const m = /^Pagination: More results available\. Use cursor: "([^"\s]+)"$/.exec(lines[at]);
  if (!m || at !== lines.length - 1 || lines[at - 1] !== '---') return null;
  return { lines: lines.slice(0, at - 1), cursor: m[1] };
}
const emptyList = (text) => EMPTY.some((re) => re.test(String(text).trim()));
/** The ids_only list: { ids, cursor } (an empty answer: no ids), or null when it is not that shape exactly. */
export function channelsOf(text) {
  if (typeof text !== 'string') return null;
  if (emptyList(text)) return { ids: [], cursor: null };
  const p = pagesOf(text);
  if (!p || !HEAD.test(p.lines[0] || '') || p.lines[1] !== '') return null;
  const ids = p.lines.slice(2);
  while (ids.length && ids.at(-1) === '') ids.pop();
  return ids.every((l) => SLACK_ID.test(l)) ? { ids, cursor: p.cursor } : null;
}
/** The full list's entry for conversation `id`: { found: { name } (a channel, its header `### #name`) or { name, user }
 * (a DM, `### DM with <name>`, its type and its user ID on the lines below), or null when the list does not hold it,
 * cursor }. Null when the answer is not a full list, or the ID appears anywhere else in it (a topic faking a block). */
export function entryOf(text, id) {
  if (typeof text !== 'string' || !SLACK_ID.test(id || '')) return null;
  if (emptyList(text)) return { found: null, cursor: null };
  const p = pagesOf(text);
  if (!p || !HEAD.test(p.lines[0] || '') || p.lines[1] !== '') return null;
  const times = text.split(id).length - 1, line = `- **ID:** ${id}`;
  if (times === 0) return { found: null, cursor: p.cursor };
  const at = p.lines.indexOf(line);
  if (times !== 1 || at < 1) return null;
  const header = p.lines[at - 1], channel = /^### #([\p{L}\p{M}\p{N}._-]+)$/u.exec(header), dm = /^### DM with (\S.*)$/.exec(header);
  if (id.startsWith('D')) {
    const user = /^- \*\*User ID:\*\* ([UW][A-Z0-9]{6,})$/.exec(p.lines[at + 2] || '')?.[1];
    return dm && p.lines[at + 1] === '- **Type:** Direct Message' && user ? { found: { name: dm[1].trim(), user }, cursor: p.cursor } : null;
  }
  return channel ? { found: { name: channel[1].normalize('NFC') }, cursor: p.cursor } : null;
}
/** A channel name that reads as what it is: no letter drawn like another's (full-width, superscript), and no Latin
 * beside an alphabet with the same shapes. */
const plainName = (n) => n === n.normalize('NFKC') && !(/\p{sc=Latin}/u.test(n) && /[\p{sc=Cyrillic}\p{sc=Greek}\p{sc=Armenian}\p{sc=Cherokee}]/u.test(n));
const LABELS = ['User ID', 'Display Name', 'Real Name', 'Email', 'Bot', 'Restricted'];
/** A detailed profile of `user`: { name (Real Name, else Display Name), domain (its email's, or null), guest
 * (Restricted: Yes), bot }. Null unless each label used is at the start of exactly one line, the User ID is that user,
 * Bot and Restricted say Yes or No, and an email is a plain ASCII address. */
export function profileOf(text, user) {
  if (typeof text !== 'string' || !USER_ID.test(user || '')) return null;
  const lines = text.replace(/\r/g, '').split('\n'), v = {};
  for (const k of LABELS) {
    const hits = lines.filter((l) => l.startsWith(`${k}:`));
    if (hits.length !== 1) return null;
    v[k] = hits[0].slice(k.length + 1).trim();
  }
  if (v['User ID'] !== user || !['Yes', 'No'].includes(v.Bot) || !['Yes', 'No'].includes(v.Restricted)) return null;
  let domain = null;
  if (v.Email) {
    if (!/^[^\s@]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v.Email) || !ASCII.test(v.Email)) return null;
    domain = v.Email.slice(v.Email.lastIndexOf('@') + 1).toLowerCase();
  }
  const name = v['Real Name'] || v['Display Name'];
  return name ? { name, domain, guest: v.Restricted === 'Yes', bot: v.Bot === 'Yes' } : null;
}
const DM_PAGES = 5, LIMIT = 200;
/** The evidence for the Slack conversation a route names, from the person's own lists and (a DM) the colleague's
 * profile, or null when it cannot be told: no name for a channel, an answer not in its shape, a DM not within five
 * pages. An ID that complete lists do not hold, or hold under another name, is a mismatch: the draft is wrong. `ask('list' | 'profile', input)` → the answer's text or null. */
export async function readSlack(route, ask) {
  try {
    const id = route?.conversation;
    if (route?.via !== 'slack' || !SLACK_ID.test(id || '')) return null;
    // a complete (no more results) slack_connect ids_only list, with these filters: absent from it is proved absent
    const connectIds = async (q) => { const l = channelsOf(await ask('list', { ...q, shared: 'slack_connect', format: 'ids_only' })); return l && !l.cursor ? l.ids : null; };
    if (route.kind === 'public' || route.kind === 'private') {
      const name = String(route.name || '').trim().replace(/^#/, '').normalize('NFC').toLowerCase();
      if (!name) return null;
      const q = { types: `${route.kind}_channel`, name_prefix: name, limit: LIMIT, exclude_archived: true };
      // membership from ids_only (no free text in it), the name from the full list with the same filters, and the
      // slack_connect list beside them: inside only when the channel is in the first and proved absent from the last
      const [ids, full, connect] = await Promise.all([ask('list', { ...q, shared: 'internal', format: 'ids_only' }), ask('list', { ...q, shared: 'internal', format: 'full' }), connectIds(q)]);
      const inside = channelsOf(ids), named = (e) => (e?.found?.name === name && plainName(name) ? name : null);
      if (!inside || !connect) return null;
      if (connect.includes(id)) return { id, name: named(entryOf(await ask('list', { ...q, shared: 'slack_connect', format: 'full' }), id)), shared: true };
      if (!inside.ids.includes(id)) return inside.cursor ? null : { id, mismatch: true };
      const entry = entryOf(full, id);
      if (named(entry)) return { id, name, shared: false };
      return entry?.found && entry.found.name !== name ? { id, mismatch: true } : null;
    }
    if (route.kind === 'dm') {
      const q = { types: 'im', limit: LIMIT };
      let cursor = null, found = null;
      for (let n = 0; n < DM_PAGES && !found; n++) {
        const e = entryOf(await ask('list', { ...q, shared: 'internal', format: 'full', ...(cursor ? { cursor } : {}) }), id);
        if (!e) return null;
        found = e.found; cursor = e.cursor;
        if (!found && !cursor) break;
      }
      if (!found && cursor) return null; // not within five pages
      // one more call: the DM proved absent from a complete slack_connect list, else it is shared (or not told)
      const [connect, who] = await Promise.all([connectIds(q), found ? ask('profile', { user_id: found.user, response_format: 'detailed' }) : null]);
      if (!connect) return null;
      if (connect.includes(id)) return { id, name: null, shared: true };
      if (!found) return { id, mismatch: true };
      const p = profileOf(who, found.user);
      return p ? { id, name: p.name, shared: false, user: found.user, domain: p.domain, guest: p.guest, bot: p.bot } : null;
    }
    if (route.kind === 'group') {
      const q = { types: 'mpim', limit: LIMIT };
      const [ids, connect] = await Promise.all([ask('list', { ...q, shared: 'internal', format: 'ids_only' }).then(channelsOf), connectIds(q)]);
      if (!ids || !connect) return null;
      if (connect.includes(id) || ids.ids.includes(id)) return { id, name: null, shared: connect.includes(id) };
      return ids.cursor ? null : { id, mismatch: true };
    }
    return null;
  } catch { return null; }
}

const ASCII = /^[\x21-\x7e]+$/;
/** An address that goes where it says: plain ASCII, and nothing before the @ that routes it on (% or !). */
const plainAddress = (a) => typeof a === 'string' && ASCII.test(a) && !/[%!]/.test(a.slice(0, a.lastIndexOf('@')));
/** Who a message reaches. Email: inside only when every To and Cc address is on a confirmed domain, matched whole.
 * The addresses say it all, so the route's `outside` is not asked: the agent knows one company domain, the owner may
 * have confirmed more. Slack: by the page's own reads (readSlack): a channel the person is in, not in Slack Connect, is
 * inside; a DM is inside only when the colleague is a full member (no guest, no bot) whose email is on a confirmed
 * domain, so changing the domains needs no new read. A group message is unknown. The route's `outside` can make a
 * Slack message outside, never inside. Else unknown. */
export function audienceOf(route, domains = [], conversation = null) {
  try {
    if (!route || typeof route !== 'object') return 'unknown';
    if (route.via === 'gmail' && !route.copyOnly) {
      const all = [...(route.to || []), ...(route.cc || [])];
      if (!all.length || !all.every(plainAddress)) return 'unknown';
      return all.every((a) => domains.includes(a.slice(a.lastIndexOf('@') + 1).toLowerCase())) ? 'inside' : 'outside';
    }
    if (route.via === 'slack') {
      const c = conversation;
      if (!c || c.id !== route.conversation || c.mismatch) return 'unknown';
      if (c.shared) return 'outside';
      if (!['public', 'private', 'dm'].includes(route.kind)) return 'unknown';
      if (route.kind === 'dm') {
        if (c.bot) return 'unknown';
        if (c.guest) return 'outside';
        if (route.outside !== false) return 'outside';
        if (!c.domain) return 'unknown';
        return domains.includes(c.domain) ? 'inside' : 'outside';
      }
      return route.outside !== false ? 'outside' : 'inside';
    }
    return 'unknown';
  } catch { return 'unknown'; }
}

// a control character other than a new line or a tab, and the marks that turn or isolate the order text reads in
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/, BIDI = /[؜‎‏‪-‮⁦-⁩]/;
// Slack reads these as a mention, a link to a person or channel, or a link whose words hide where it goes: a group
// mention however it is wrapped (_@here_, x_@channel), a labelled link, a Markdown link (also with a space or a line
// break between its parts) and a reference link
const SLACK_SPECIAL = [/<[!@#]/, /<[^<>|]*\|[^<>]*>/, /\[[^\]]*\]\([^)]*\)/, /\][ \t\r\n]+\(/, /^[ \t]*\[[^\]\n]+\]:[ \t]*\S/m, /@(channel|here|everyone)(?![a-z0-9])/i];
/** Whether these words go as the card shows them: no control or bidi characters in them or the subject, every address
 * plain ASCII, and on Slack no group mention or link with its own label (it would not read there as on the card). */
export function plainOf(route, text) {
  try {
    if (typeof text !== 'string' || !text.trim()) return { refused: 'empty' };
    if (CONTROL.test(text) || BIDI.test(text)) return { refused: 'characters' };
    if (route?.via === 'gmail') {
      if (![...(route.to || []), ...(route.cc || [])].every(plainAddress)) return { refused: 'address' };
      if (CONTROL.test(route.subject ?? '') || BIDI.test(route.subject ?? '') || /[\r\n\t]/.test(route.subject ?? '')) return { refused: 'subject' };
    }
    if (route?.via === 'slack' && text.length > 5000) return { refused: 'long' }; // Slack's limit for one message
    if (route?.via === 'slack' && SLACK_SPECIAL.some((re) => re.test(text))) return { refused: 'slack' };
    return { ok: true };
  } catch { return { refused: 'unreadable' }; }
}
