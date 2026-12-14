// WHERE A MESSAGE GOES. A Prepared message's route, read from its `Send to`, and the one connector call that saves it as
// a private draft in the person's own Slack or Gmail. The page saves a draft only on the person's press of Save draft,
// and never sends (docs/adr/0016-the-page-saves-drafts-on-the-owners-press.md). Pure. Its interface:
//   routeOf(sendTo, kind, target) → { route } | { refused: why } | {} (no `Send to`); never throws
//   draftCall(route, snapshot)  → { via, input } for the connector's draft tool; snapshot = { text }
//   subjectOf(route)            → the subject an email shows and is saved with ('' for Slack)
//   VIA                         each app the page can save a draft in: its words, its default server and draft tool
//
// `Send to` is one JSON object, written by the scheduled agent only from ids, addresses and subjects it read in the
// source (automation-work-template.md, Step 6):
//   Slack  {"via":"slack","conversation":"C…|D…|G…","kind":"dm|group|private|public","mode":"post|thread",
//           "root":"<10 digits>.<6 digits>" (thread only),"outside":true|false,"name":"#channel or person"}
//   Gmail  {"via":"gmail","mode":"new|reply","to":["…"],"cc":["…"],"subject":"…",
//           "message":"<id of the message answered>","thread":"<thread id>" (both reply only),"outside":true|false}
//   other  {"via":"outlook"|"email","to":["…"],"cc":["…"],"subject":"…","outside":true|false} → shown, Copy only
// An optional "v":1 names the format. Anything else is refused, never guessed: an unknown key or version, a field the
// mode needs and lacks (or one it must not have), an id or time stamp that does not read as one, an address that is
// not one, a field of the wrong type (a list where text goes), a Slack route whose conversation or thread is not the
// one its `Target URL` permalink names, or a route for another kind (an `Email` with a Slack route). A refused route
// leaves the draft Copy only. A `Target URL` alone never makes a route.

export const VIA = {
  slack: { name: 'Slack', server: 'Slack', draft: 'slack_send_message_draft', drafts: 'https://app.slack.com/client' },
  gmail: { name: 'Gmail', server: 'Gmail', draft: 'create_draft', drafts: 'https://mail.google.com/mail/u/0/#drafts' },
};
const COPY_ONLY = { outlook: 'Outlook', email: 'email' };
const PROVIDERS = ['slack', 'gmail', 'outlook', 'email'], SLACK_KINDS = ['dm', 'group', 'private', 'public'];
/** The draft tools the page may call: one per app, and only these (a page config may name the server, never another
 * tool). */
export const DRAFT_TOOLS = { slack: 'slack_send_message_draft', gmail: 'create_draft' };
/** The names a connector may give an app's draft tool: as written in DRAFT_TOOLS, or the same with the app's name and
 * `_` added in front or taken away (`create_draft` or `gmail_create_draft`; `slack_send_message_draft` or
 * `send_message_draft`), as Notion's connector names its tools with `notion-` or without. Never another tool. */
export function draftNames(via) {
  const name = Object.prototype.hasOwnProperty.call(DRAFT_TOOLS, via) ? DRAFT_TOOLS[via] : null, pre = `${via}_`;
  return name ? [name, name.startsWith(pre) ? name.slice(pre.length) : pre + name] : [];
}

const KEYS = {
  slack: ['v', 'via', 'conversation', 'kind', 'mode', 'root', 'outside', 'name'],
  gmail: ['v', 'via', 'mode', 'to', 'cc', 'subject', 'message', 'thread', 'outside'],
  other: ['v', 'via', 'to', 'cc', 'subject', 'outside'],
};
const CONVERSATION = /^[CDG][A-Z0-9]{8,}$/, TS = /^\d{10}\.\d{6}$/, GMAIL_ID = /^[A-Za-z0-9_-]{8,64}$/;
const ADDRESS = /^[^\s@,;:<>()[\]"']+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
const addresses = (v, need) => Array.isArray(v) && (!need || v.length > 0) && v.every((a) => typeof a === 'string' && ADDRESS.test(a));
const no = (why) => ({ refused: why });

/** The route a draft of `kind` (Reply, Nudge, Email) takes, from its `Send to`: { route }, { refused } or {} when the
 * row has none. `target`: its `Target URL`; a Slack permalink there must name the same conversation and thread. Never
 * throws: a value it cannot read is refused, and the draft keeps Copy. */
export function routeOf(sendTo, kind = '', target = null) {
  try { return read(sendTo, kind, target); } catch { return no('unreadable'); }
}
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const str = (v) => typeof v === 'string';
function read(sendTo, kind, target) {
  if (sendTo == null) return {};
  if (!str(sendTo)) return no('not text');
  const raw = sendTo.trim();
  if (!raw) return {};
  let o; try { o = JSON.parse(raw); } catch { return no('not JSON'); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return no('not an object');
  if (own(o, 'v') && o.v !== 1) return no('version');
  if (!str(o.via) || !PROVIDERS.includes(o.via)) return no('via');
  const via = o.via, keys = KEYS[own(VIA, via) ? via : 'other'];
  const extra = Object.keys(o).find((k) => !keys.includes(k)); // '' and __proto__ too
  if (extra != null) return no(`unknown key ${JSON.stringify(extra)}`);
  if (typeof o.outside !== 'boolean') return no('outside');
  if (!str(kind) || !/^(reply|nudge|email)$/i.test(kind)) return no(kind ? `a ${kind} has no route` : 'kind');
  const email = /^email$/i.test(kind);
  if (via === 'slack') {
    if (email) return no('an email with a Slack route');
    if (!str(o.conversation) || !CONVERSATION.test(o.conversation)) return no('conversation');
    if (!str(o.kind) || !SLACK_KINDS.includes(o.kind)) return no('kind');
    if ((o.kind === 'dm') !== o.conversation.startsWith('D')) return no('kind and conversation disagree');
    if (o.mode === 'thread') { if (!str(o.root) || !TS.test(o.root)) return no('root'); }
    else if (o.mode !== 'post' || own(o, 'root')) return no('mode and root');
    if (own(o, 'name') && (!str(o.name) || !o.name.trim())) return no('name');
    const link = slackLink(target);
    if (link && (link.channel !== o.conversation || (o.mode === 'thread' ? (link.thread || link.ts) !== o.root : !!link.thread))) return no('Target URL names another conversation or thread');
    return { route: { via, conversation: o.conversation, kind: o.kind, mode: o.mode, root: o.mode === 'thread' ? o.root : null, outside: o.outside, name: str(o.name) ? o.name.trim() : '' } };
  }
  if (!addresses(o.to, true)) return no('to');
  if (own(o, 'cc') && !addresses(o.cc, false)) return no('cc');
  if (!str(o.subject)) return no('subject');
  const to = [...o.to], cc = own(o, 'cc') ? [...o.cc] : [];
  if (via !== 'gmail') return { route: { via, copyOnly: true, client: COPY_ONLY[via], to, cc, subject: o.subject, outside: o.outside } };
  if (o.mode === 'reply') {
    if (!str(o.message) || !GMAIL_ID.test(o.message) || !str(o.thread) || !GMAIL_ID.test(o.thread)) return no('reply ids');
  } else if (o.mode !== 'new' || own(o, 'message') || own(o, 'thread') || !o.subject.trim()) return no('mode');
  return { route: { via, mode: o.mode, to, cc, subject: o.subject, message: o.mode === 'reply' ? o.message : null, thread: o.mode === 'reply' ? o.thread : null, outside: o.outside } };
}
/** A Slack permalink's conversation, message and thread (`https://<team>.slack.com/archives/C…/p<16 digits>`, with
 * `thread_ts` for a message inside a thread; an Enterprise Grid team's `<team>.enterprise.slack.com` too). A link to
 * the conversation alone (`/archives/C…`) names no message and no thread (ts and thread null), so it never confirms a
 * thread. Null for any other link. */
export function slackLink(url) {
  const m = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.slack\.com\/archives\/([CDG][A-Z0-9]{8,})(?:\/p(\d{10})(\d{6}))?\/?(?:\?([^#]*))?(?:#.*)?$/i.exec(str(url) ? url.trim() : '');
  if (!m) return null;
  const thread = m[2] ? /(?:^|&)thread_ts=(\d{10}\.\d{6})(?:&|$)/.exec(m[4] || '')?.[1] || null : null;
  return { channel: m[1], ts: m[2] ? `${m[2]}.${m[3]}` : null, thread };
}

/** An email's subject as it shows and is saved: its own for a new email; for a reply, "Re: " and its thread's. */
export function subjectOf(route) {
  if (!route || route.via === 'slack') return '';
  const s = route.subject.trim();
  return route.mode === 'reply' && s && !/^re:/i.test(s) ? `Re: ${s}` : s;
}

/** The input of the draft tool that keeps `snapshot.text` as a private draft where `route` goes: its words exactly as
 * typed. Slack's thread time stamp only for a thread; Gmail's reply id only for a reply. */
export function draftCall(route, { text }) {
  const body = String(text ?? '');
  if (route?.via === 'slack') return { via: 'slack', input: { channel_id: route.conversation, message: body, ...(route.mode === 'thread' ? { thread_ts: route.root } : {}) } };
  if (route?.via === 'gmail') return { via: 'gmail', input: { to: [...route.to], ...(route.cc.length ? { cc: [...route.cc] } : {}), subject: subjectOf(route), body, ...(route.mode === 'reply' ? { replyToMessageId: route.message } : {}) } };
  throw new Error(`no drafts in ${route?.via}`);
}
