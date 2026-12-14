// SENDING. Where a Prepared message goes, and the one connector call that sends it or saves it as a draft there. The
// page sends only when the person presses Send now (and confirms) or Save draft; the scheduled agent never sends
// (docs/adr/0015-the-page-sends-on-the-owners-press.md). Its interface:
//   sendTarget(sendTo, targetUrl, { email })  → { via: 'slack', channel, thread } | { via: 'gmail', to, subject, reply } | null
//   mailOf(sendTo)                  → { client, to, subject, reply } for an email in any client, or null
//   sendCall(target, text, mode)    → { via, tool, input } for mode 'send' or 'draft'
//   VIA                             the connector each `via` goes through, by its default server name, and the words for it
//
// `Send to` (a Prepared row's property, written by the agent) names the destination in a form the connectors take:
//   slack | <channel or DM id> | <thread ts, when it answers in a thread>
//   <email client> | <address>, <address> | <subject> | <message id it answers, when it is a reply>
// An email's client is `gmail` when it goes through Gmail, which the page can send to and save drafts in; another client
// (`outlook`, or just `email`) gives the page the email's subject to show, and copy only. A row without `Send to` that is
// no email is sent to the Slack message its `Target URL` links to, when that is a Slack permalink (a reply in the thread
// it is in); an email without one, and anything else, has no target: the page offers copy only.

export const VIA = {
  slack: { server: 'Slack', name: 'Slack', drafts: 'your Slack drafts' },
  gmail: { server: 'Gmail', name: 'Gmail', drafts: 'your Gmail drafts' },
};

const MSG = /^(?=.*\d)[\w\-=+.:<>@/]{8,}$/, ID = /^[A-Z0-9]{8,}$/, TS = /^\d{9,}\.\d{1,6}$/, MAIL = /^[^\s@,|]+@[^\s@,|]+\.[^\s@,|]+$/;

const partsOf = (sendTo) => String(sendTo || '').split('|').map((s) => s.trim());

/** An email's destination as `Send to` names it, in whichever client: the client's name, the addresses, the subject
 * and the message it answers (a reply); null when `Send to` names no email. */
export function mailOf(sendTo) {
  const parts = partsOf(sendTo), client = parts[0].toLowerCase();
  if (!client || client === 'slack') return null;
  const to = (parts[1] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!to.length || !to.every((a) => MAIL.test(a))) return null;
  // a subject may hold a "|" of its own: the message id is the last part only when it reads as one
  const rest = parts.slice(2), reply = rest.length > 1 && MSG.test(rest.at(-1)) ? rest.pop() : null;
  return { client, to, subject: rest.join(' | '), reply };
}

/** The destination the page can send a draft to, from its `Send to` and, for a draft that is no email (`email`
 * false), its Slack `Target URL`; null when there is none. */
export function sendTarget(sendTo, targetUrl, { email = false } = {}) {
  const parts = partsOf(sendTo), via = parts[0].toLowerCase();
  if (via === 'slack' && ID.test(parts[1] || '')) return { via, channel: parts[1], thread: TS.test(parts[2] || '') ? parts[2] : null };
  const mail = mailOf(sendTo);
  if (mail) return mail.client === 'gmail' ? { via: 'gmail', to: mail.to, subject: mail.subject, reply: mail.reply } : null;
  return email || parts[0] ? null : slackLink(targetUrl);
}

/** A Slack permalink as a place to answer: its channel, and the thread it is in (or the message it links to, which a
 * reply starts a thread under). */
function slackLink(url) {
  let u; try { u = new URL(String(url || '')); } catch { return null; }
  if (u.protocol !== 'https:' || !/(^|\.)slack\.com$/.test(u.hostname)) return null;
  const m = u.pathname.match(/^\/archives\/([A-Z0-9]{8,})\/p(\d{10})(\d{6})\/?$/);
  if (!m) return null;
  const thread = u.searchParams.get('thread_ts');
  return { via: 'slack', channel: m[1], thread: TS.test(thread || '') ? thread : `${m[2]}.${m[3]}` };
}

/** The connector call that sends `text` to `target` (mode 'send') or saves it there as a draft (mode 'draft'). */
export function sendCall(target, text, mode) {
  const body = String(text || '');
  if (target.via === 'slack') {
    const input = { channel_id: target.channel, message: body, ...(target.thread ? { thread_ts: target.thread } : {}) };
    return { via: 'slack', tool: mode === 'send' ? 'slack_send_message' : 'slack_send_message_draft', input };
  }
  if (target.via === 'gmail') {
    if (mode === 'send' && target.reply) return { via: 'gmail', tool: 'reply', input: { messageId: target.reply, body, to: target.to } };
    if (mode === 'send') return { via: 'gmail', tool: 'send_message', input: { to: target.to, subject: target.subject, body } };
    return { via: 'gmail', tool: 'create_draft', input: { to: target.to, subject: target.subject, body, ...(target.reply ? { replyToMessageId: target.reply } : {}) } };
  }
  throw new Error(`no way to send through ${target.via}`);
}
