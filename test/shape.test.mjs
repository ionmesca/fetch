// The mapping both ways (app/record/shape.mjs): the made-up record (host/fixtures.mjs) read into the page's data, awkward rows, and
// each kind of change on the page written back as the right Notion properties.   node --test test/*.test.mjs
import './berlin.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { now, setNow } from '../app/days.mjs';
import { fixtures } from '../host/fixtures.mjs';
import * as edit from '../app/changes.mjs';
import { STATUS, actionQuery, addTodo, clearWake, databaseIn, forTests, fromView, inputOf, iso, keyQuery, list, lostLink, mendLinks, pageId, queries, rowQuery, textOf, toPage, toWrites, viewIn } from '../app/record/shape.mjs';

const { linksOf, midnight, oneMark, relatedOf, runOf, shippedOf, todoOf } = forTests;

setNow('2026-12-04T09:40:00');
const PERSON = 'Robin Example';
const raw = fixtures(now(), { person: PERSON });
const CFG = { todosDsId: 't', preparedDsId: 'p', sessionsDsId: 's', eventsDsId: 'e', meetingsDsId: 'm', rollupDsId: 'r' };
/** What Notion answers to the page's window queries: each database's rows that the query's WHERE keeps. */
const windowed = () => Object.fromEntries(queries(CFG, '2026-12-04').map((q) => [q.key, raw[q.of || q.key].filter(q.test)]));
const D = toPage(windowed(), { person: PERSON, readAt: '2026-12-04T09:35:00+01:00' });
const byTitle = (title) => D.items.find((t) => t.title === title);

test('the window: every open to-do, those closed in 14 days, those done up to 35 days back for Progress; nothing older, nothing not mine', () => {
  assert.equal(D.items.length, raw.todos.filter((r) => !['Done', 'Not mine'].includes(r.Status) && JSON.parse(r['Part of']).length === 0).length);
  assert.ok(!D.closed.some((x) => x.title === 'An old one, closed long ago') && D.closed.some((x) => x.title === 'One from four weeks back'));
  assert.ok(!D.closed.some((x) => x.title === 'Not mine after all') && !D.items.some((x) => x.title === 'Not mine after all'));
  assert.ok(D.closed.length >= 25 && D.closed.every((x) => x.day <= D.today && x.id));
  assert.ok(D.done.every((x) => x.day > '2026-11-27'));
  assert.equal(D.today, '2026-12-04'); assert.equal(D.dateLine, 'Fri 4 Dec'); assert.equal(D.asOf, 'Fri 4 Dec, 09:35');
});

test('states, snoozes, a person-started session, a maybe, a personal to-do, one with no area', () => {
  assert.equal(byTitle('Get the legal wording for the banner').state, 'waiting');
  assert.equal(byTitle('Get the legal wording for the banner').waitingOn, 'Noor (the legal wording)');
  assert.deepEqual(byTitle('Revisit the colour audit').snz, { day: '2026-12-09', min: 9 * 60 });
  const research = byTitle('Compare the newsletter tools');
  assert.equal(research.state, 'flight'); assert.equal(research.flightBy, 'you');
  assert.equal(byTitle('Generate the token documentation').flightBy, undefined);
  assert.equal(byTitle('Generate the token documentation').kids.find((k) => k.kind === 'agent').url, 'https://claude.ai/code/session_example');
  const maybe = byTitle('Look into the slow dashboard filter');
  assert.equal(maybe.state, 'maybe'); assert.equal(maybe.start.ask, true);
  assert.equal(byTitle('Book the table for the birthday dinner').n.side, 'Personal');
  const bare = byTitle('Clean up the Figma library');
  assert.equal(bare.area, null); assert.equal(bare.type, null); assert.equal(bare.due, null); assert.equal(bare.day, null);
});

test('what is prepared: a reply, a nudge, an email, a brief, a prep, a decision, each with its own copy button; a message puts a to-do on today wherever it lives', () => {
  const reply = byTitle('Reply to Lea on the onboarding copy');
  assert.equal(reply.start.kind, 'message'); assert.equal(reply.start.to, 'Lea'); assert.equal(reply.start.act, 'Copy reply'); assert.ok(reply.ready && !reply.day);
  assert.ok(reply.start.prep && reply.start.url?.startsWith('https://'));
  assert.equal(byTitle('Nudge Sam about the hiring brief').start.act, 'Copy nudge');
  assert.equal(byTitle('Audit the spacing tokens').start.kind, 'agent');
  assert.equal(byTitle('Review the toggle switch').start.kind, 'review'); assert.ok(byTitle('Review the toggle switch').start.copy);
  const prep = byTitle('Prep the roadmap check-in').start, brief = byTitle('Audit the spacing tokens').start, decision = byTitle('Decide the empty state wording').start;
  assert.deepEqual([prep.sheet, prep.act, prep.then], ['prep', 'Copy prep', null]);
  assert.deepEqual([brief.sheet, brief.act, brief.then, brief.to], ['brief', 'Copy brief', 'Mark started', 'Claude Code']);
  assert.deepEqual([decision.kind, decision.sheet, decision.act, decision.then], ['decision', 'decision', 'Copy decision', null]);
  assert.match(decision.copy, /Draft reply/);
  const email = byTitle('Book the table for the birthday dinner').start;
  assert.deepEqual([email.word, email.act, email.where], ['email', 'Copy email', 'Personal Gmail']);
  assert.equal(byTitle('Write the release note for the table').start.kind, 'do');
});

test('a prep linked to its meeting: the meeting\'s title, day, times and link', () => {
  assert.deepEqual(byTitle('Prep the roadmap check-in').meet, { title: 'Roadmap check-in', day: '2026-12-04', s: 16 * 60 + 45, e: 17 * 60 + 15, url: 'https://zoom.us/j/0' });
  assert.equal(byTitle('Tidy the icon set').meet, undefined);
});

test('a prep\'s connections: the open to-dos linked to its meeting, the one its draft is on first, none closed', () => {
  const url = (n) => `https://www.notion.so/${String(n).padStart(32, '0')}`, at = (h, m = 0) => new Date(`2026-12-04T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+01:00`).toISOString();
  const meeting = (n, title, h) => ({ url: url(n), Title: title, 'date:Start:start': at(h), 'date:End:start': at(h, 45), 'All day': '__NO__', Kind: 'Meeting', Attendees: '[]', RSVP: 'Accepted', Prep: `What ${n} is about.` });
  const todo = (n, title, more = {}) => ({ url: url(n), Title: title, Status: 'Not started', Meeting: JSON.stringify([url(11)]), ...more });
  const todos = [todo(1, 'Read the notes'), todo(2, 'Bring the numbers', { Type: 'Meeting prep' }), todo(3, 'Book the room', { Status: 'Done', 'date:Done at:start': at(8) }), todo(4, 'Elsewhere', { Meeting: '[]' })];
  const draft = { url: url(21), 'To-do': JSON.stringify([url(2)]), Kind: 'Prep', Text: 'The numbers to bring.', Where: 'Meeting "Budget review"', State: 'Ready', 'date:Made at:start': at(8) };
  const preps = (prepared) => toPage({ todos, prepared, sessions: [], events: [], meetings: [meeting(11, 'Budget review', 14), meeting(12, 'Stand-up', 16)] }, { person: PERSON }).days[0].meetings.map((m) => m.prep.todos);
  assert.deepEqual(preps([]), [[pageId(url(1)), pageId(url(2))], []], 'linked to the meeting, no draft');
  assert.deepEqual(preps([draft]), [[pageId(url(2)), pageId(url(1))], []], 'the draft\'s to-do first');
});

test('a prep draft on a to-do linked to two meetings goes to the meeting it is for; when that cannot be told, each keeps its own prep', () => {
  const url = (n) => `https://www.notion.so/${String(n).padStart(32, '0')}`, at = (h, m = 0) => new Date(`2026-12-04T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+01:00`).toISOString();
  const meeting = (n, title, h, more = {}) => ({ url: url(n), Title: title, 'date:Start:start': at(h), 'date:End:start': at(h, 45), 'All day': '__NO__', Kind: 'Meeting', Attendees: '[]', RSVP: 'Accepted', Prep: `What ${n} is about.`, 'Meeting URL': `https://zoom.us/j/${n}`, ...more });
  const todo = { url: url(1), Title: 'Bring the numbers', Status: 'Not started', Type: 'Meeting prep', Meeting: JSON.stringify([url(11), url(12)]) };
  const draft = (more = {}) => ({ url: url(21), 'To-do': JSON.stringify([url(1)]), Kind: 'Prep', Text: 'The numbers to bring.', Where: 'Meeting "Budget review"', State: 'Ready', 'date:Made at:start': at(8), ...more });
  const read = (p, meetings) => { const P = toPage({ todos: [todo], prepared: [p], sessions: [], events: [], meetings }, { person: PERSON }), all = P.days.flatMap((d) => d.meetings); return { meet: P.items[0].meet?.title, on: (title, h) => all.find((m) => m.title === title && m.s === h * 60)?.prep }; };
  // told by the title its Where names: the second of the two linked meetings
  let got = read(draft(), [meeting(11, 'Design review', 11), meeting(12, 'Budget review', 14)]);
  assert.deepEqual([got.on('Budget review', 14).text, got.on('Budget review', 14).draft, got.on('Budget review', 14).todo], ['The numbers to bring.', pageId(url(21)), pageId(url(1))]);
  assert.deepEqual([got.on('Design review', 11).text, got.on('Design review', 11).draft], ['What 11 is about.', undefined], 'the other meeting keeps its own prep');
  assert.equal(got.meet, 'Budget review', 'and the to-do shows the meeting its draft is for');
  // a prep's connections: the open to-dos linked to its meeting, with or without a draft
  assert.deepEqual([got.on('Budget review', 14).todos, got.on('Design review', 11).todos], [[pageId(url(1))], [pageId(url(1))]]);
  // told by its target, where the titles are the same
  got = read(draft({ Where: 'Meeting "Review"', 'Target URL': 'https://zoom.us/j/12' }), [meeting(11, 'Review', 11), meeting(12, 'Review', 14)]);
  assert.deepEqual([got.on('Review', 11).draft, got.on('Review', 14).draft], [undefined, pageId(url(21))]);
  // not to be told (one title, one link): the draft is on neither, and the to-do names no meeting
  got = read(draft({ Where: 'Meeting "Review"', 'Target URL': 'https://zoom.us/j/0' }), [meeting(11, 'Review', 11, { 'Meeting URL': 'https://zoom.us/j/0' }), meeting(12, 'Review', 14, { 'Meeting URL': 'https://zoom.us/j/0' })]);
  assert.deepEqual([got.on('Review', 11).text, got.on('Review', 14).text, got.meet], ['What 11 is about.', 'What 12 is about.', undefined]);
  // an occurrence that is over is no candidate: the one still to come has the draft
  got = read(draft({ Where: 'Meeting "Review"', 'Target URL': 'https://zoom.us/j/0' }), [meeting(11, 'Review', 8, { 'Meeting URL': 'https://zoom.us/j/0' }), meeting(12, 'Review', 14, { 'Meeting URL': 'https://zoom.us/j/0' })]);
  assert.deepEqual([got.on('Review', 14).draft, got.meet], [pageId(url(21)), 'Review']);
});

test('sessions as the record holds them: tool, state, who started it, when, result and link, oldest first', () => {
  const [r] = byTitle('Migrate the old banners').runs;
  assert.deepEqual([r.tool, r.logo, r.state, r.by, r.when, r.url], ['Claude Code', 'claude-code', 'finished', 'runner', '07:40', 'https://claude.ai/code/session_banners']);
  assert.match(r.result, /14 of 16/);
  assert.deepEqual(byTitle('Clean up the Figma library').runs.map((x) => [x.tool, x.state]), [['Claude', 'failed']]);
  assert.deepEqual(byTitle('Compare the newsletter tools').runs.map((x) => [x.state, x.by]), [['started', 'you']]);
});

test('a closed to-do keeps what was done and when: its outcome, the time it was closed, where it came from', () => {
  const done = D.ended.find((x) => x.title === 'Review the date picker');
  assert.ok(done.done && done.ended && /^Shipped|^Reduced/.test(done.outcome) && done.closedAt === '08:00');
  const own = D.ended.find((x) => x.title === 'Ship the button states');
  assert.equal(own.origin, 'self-started'); assert.match(own.outcome, /focus ring/);
  const gone = D.ended.find((x) => x.title === 'Not mine after all');
  assert.ok(gone.gone && gone.outcome === 'Lea took the logo work.' && /^Thu 3 Dec|^Yesterday/.test(gone.closedAt));
  assert.ok(D.done.every((x) => x.id), 'each done to-do keeps its id, so its row opens it');
});

test('a to-do with parts: the parts nest under it and are not to-dos of their own', () => {
  const t = byTitle('Ship the new table');
  assert.deepEqual(t.kids.filter((k) => k.kind === 'part').map((k) => [k.label, k.state]), [['Table: dense rows', 'done'], ['Table: sticky header', 'todo']]);
  assert.ok(!byTitle('Table: sticky header'));
  assert.ok(!D.closed.some((x) => x.title === 'Table: dense rows'));
});

test('text fields that hold lists: Links, Related work, Decided, Still open', () => {
  const t = byTitle('Ship the new table');
  assert.deepEqual(t.links, [{ label: 'Spec', url: 'https://www.notion.so/example/spec', logo: 'notion' }, { label: 'Design', url: 'https://www.figma.com/design/example', logo: 'figma' }]);
  assert.deepEqual(t.kids.filter((k) => k.kind !== 'part').map((k) => [k.kind, k.label, k.state]), [['ticket', 'PUP-388', 'flight'], ['pr', 'Table density', 'waiting']]);
  const d = byTitle('Decide the empty state wording');
  assert.deepEqual(d.decided, ['Keep it short', 'No illustrations']); assert.deepEqual(d.openQ, ['Who signs off?']);
  assert.deepEqual(linksOf(['https://example.com/a', 'Bad | javascript:alert(1)', 'Plain words']), [{ label: 'Link', url: 'https://example.com/a', logo: null }]);
  assert.deepEqual(relatedOf(['pr | A | merged | https://x.example', '| | |']), [{ kind: 'pr', label: 'A', state: 'todo', url: 'https://x.example' }]);
});

test('activity: the trail in order, the latest as the reason, the person\'s own words never unread', () => {
  const t = byTitle('Ship the new table');
  assert.deepEqual(t.trail.map((x) => x.text), ['The density toggle is in.', 'Review requested']);
  assert.equal(t.act.text, 'Review requested'); assert.equal(t.act.ago, '5h'); assert.equal(t.unread, true);
  // who said it: the record's name, with its directory key for a picture; the person as You; the automation as Fetch
  const legal = byTitle('Get the legal wording for the banner');
  assert.deepEqual(legal.trail.map((x) => [x.who, !!x.mine]), [['You', true], ['Noor Haddad', false]]);
  assert.equal(legal.act.text, legal.trail[1].text, 'the latest word is someone else\'s');
  const row = raw.todos.find((r) => r.Title === 'Tidy the icon set'), said = { ...raw.events.find((e) => e.Kind === 'Source activity'), url: 'https://www.notion.so/eeee', 'To-do': JSON.stringify([row.url]), Who: PERSON };
  const mine = toPage({ todos: [row], events: [said] }, { person: PERSON }).items[0];
  assert.equal(mine.trail.length, 1); assert.equal(mine.trail[0].who, 'You'); assert.equal(mine.unread, false); assert.equal(mine.act, null);
  // the person's own picture: `me` is their key in the directory, and the directory's entry comes with the page
  const known = toPage({ todos: [row], events: [said] }, { person: PERSON, directory: { Robin: { name: 'Robin', title: 'Designer', img: 'data:,' } } });
  assert.equal(known.me, 'Robin'); assert.equal(known.people.Robin.img, 'data:,');
  assert.equal(toPage({ todos: [row], events: [said] }, { person: PERSON }).me, PERSON, 'no directory: the name as written');
  assert.equal(D.ended.find((x) => x.title === 'Ship the button states').trail.at(-1).who, 'Fetch');
  const seen = toPage(windowed(), { person: PERSON, seen: { [t.id]: '2026-12-04T09:00:00Z' } });
  assert.equal(seen.items.find((x) => x.id === t.id).unread, false);
});

test('due days, as the page words them; urgent when late', () => {
  assert.deepEqual(byTitle('Review the toggle switch').due, { late: true, text: 'Due today' });
  assert.deepEqual(byTitle('Ship the new table').due, { late: true, text: 'Was due Wed' });
  assert.equal(byTitle('Ship the new table').urgent, true);
  assert.deepEqual(byTitle('Draft the quarterly design update').due, { late: false, text: 'Due Thu' });
});

test('the calendar: fifteen working days, declined and all-day meetings kept apart, read up to a day', () => {
  assert.equal(D.days.length + D.ahead.length, 15);
  assert.equal(D.days[0].key, '2026-12-04'); assert.equal(D.days[1].key, '2026-12-07');
  assert.ok(D.days.reduce((a, d) => a + d.meetings.length, 0) > 10);
  const { cal, ...first } = D.days[0].meetings[0];
  assert.deepEqual(first, { s: 600, e: 630, at: '10:00', title: 'Stand-up' });
  assert.ok(!D.days[1].meetings.some((m) => m.title === 'Customer call'), 'a declined meeting is not on the day');
  assert.deepEqual(D.days.map((d) => d.allDay.length), [0, 0, 1, 0, 0], 'an all-day meeting ends the day before its end date');
  assert.equal(D.readTo, '2026-12-14');
  assert.equal(D.rollup, undefined, 'the roll-up is not read (nothing on the page shows it yet)');
});

test('focus blocks (Meetings.Kind = Focus) are kept apart from meetings: drawn on their day, never meeting time', () => {
  assert.deepEqual(D.days[0].focus.map(({ cal, ...b }) => b), [{ s: 510, e: 600, at: '08:30', title: 'Focus time' }]);
  assert.ok(D.days.every((d) => !d.meetings.some((m) => m.title === 'Focus time')), 'a focus block is no meeting');
  assert.deepEqual(D.days.map((d) => d.focus.length), [1, 0, 1, 0, 1]);
  const met = D.met.find((m) => m.day === '2026-12-04'), plain = toPage({ ...windowed(), meetings: windowed().meetings.filter((r) => r.Kind !== 'Focus') }, { person: PERSON, readAt: '2026-12-04T09:35:00+01:00' }).met.find((m) => m.day === '2026-12-04');
  assert.deepEqual(met, plain, 'focus time leaves the meeting count and the longest free stretch as they were');
  const old = toPage({ ...windowed(), meetings: windowed().meetings.map(({ Kind, ...r }) => r) }, { person: PERSON, readAt: '2026-12-04T09:35:00+01:00' });
  assert.ok(old.days[0].meetings.some((m) => m.title === 'Focus time') && old.days[0].focus.length === 0, 'a row with no Kind, written before it existed, reads as a meeting');
});

test('every calendar entry carries what its side panel shows, as the record holds it: kind, day, people, organiser, answer, links, open to-dos', () => {
  const ev = D.days[0].meetings[0].cal;
  assert.deepEqual(ev, { id: ev.id, fromDay: '2026-12-04', toDay: '2026-12-04', from: '10:00', until: '10:30', day: '2026-12-04', title: 'Stand-up', kind: 'meeting', rsvp: 'Accepted', recurring: true, url: 'https://zoom.us/j/0', notes: null, people: ['Mo', 'Juno'], organizer: 'mo@example.com', todos: [] });
  assert.match(ev.id, /^[0-9a-f]{32}$/);
  const focus = D.days[0].focus[0].cal;
  assert.equal(focus.kind, 'focus'); assert.deepEqual([focus.people, focus.organizer, focus.url], [[], null, null]);
  const roadmap = D.days.flatMap((d) => d.meetings).find((m) => m.title === 'Roadmap check-in');
  assert.ok(roadmap.prep && roadmap.cal.todos.length === 1 && roadmap.prep.todos === roadmap.cal.todos, 'a prep\'s to-dos are its meeting\'s');
  const allDay = D.days.find((d) => d.allDay.length);
  assert.deepEqual(allDay.allDayEntries.map((e) => [e.title, e.allDay, e.day]), [[allDay.allDay[0], true, allDay.key]], 'an all-day entry, at the same place as its title');
  const own = toPage({ ...windowed(), meetings: windowed().meetings.map((r) => (r.Title === 'Stand-up' ? { ...r, Organizer: PERSON, 'Notes URL': 'https://www.notion.so/notes', 'Meeting URL': 'http://insecure.example.com' } : r)) }, { person: PERSON, readAt: '2026-12-04T09:35:00+01:00' }).days[0].meetings[0].cal;
  assert.deepEqual([own.organizer, own.notes, own.url], [true, 'https://www.notion.so/notes', null], 'the person\'s own meeting, and only https links');
});

test('done newest first, by the instant: the page writes UTC, the automation a local offset', () => {
  const row = (id, doneAt) => ({ url: `https://www.notion.so/${id.repeat(32)}`, Title: id, Status: 'Done', 'date:Done at:start': doneAt, 'Part of': '[]' });
  const P = toPage({ todos: [row('a', '2026-12-03T09:30:00.000Z'), row('b', '2026-12-03T11:00:00+01:00'), row('c', '2026-12-03T10:15:00+01:00'), row('d', '2026-12-03T08:00:00.000Z')] }, { person: PERSON });
  // in Berlin: b 11:00, a 10:30 (09:30 UTC), c 10:15, d 09:00 (08:00 UTC); as text the order would be b, c, a, d
  assert.deepEqual(P.closed.map((x) => x.title), ['b', 'a', 'c', 'd']);
});

test('a row with nothing in it reads safely', () => {
  const t = todoOf({ url: 'https://www.notion.so/Abc-0123456789abcdef0123456789ABCDEF' });
  assert.equal(t.id, '0123456789abcdef0123456789abcdef'); assert.equal(t.title, 'Untitled'); assert.equal(t.state, 'todo');
  assert.deepEqual([t.people, t.links, t.parts, t.decided], [[], [], [], []]);
  assert.deepEqual(list('["A","B"]'), ['A', 'B']); assert.deepEqual(list(['A']), ['A']); assert.deepEqual(list('A, B'), ['A', 'B']); assert.deepEqual(list(null), []);
  assert.equal(iso('2026-12-07 16:49:32Z'), '2026-12-07T16:49:32Z'); assert.equal(pageId('12345678-9abc-4def-8123-000000000077'), '123456789abc4def8123000000000077');
  const P = toPage({ todos: [{ url: 'https://www.notion.so/0123456789abcdef0123456789abcdef' }] }, { person: PERSON });
  assert.equal(P.items.length, 1); assert.equal(P.items[0].start.kind, 'do'); assert.deepEqual(P.closed, []);
});

test('the queries: one page of SQL each, bound values, the window by the day', () => {
  const qs = queries(CFG, '2026-12-04');
  assert.deepEqual(qs.map((q) => q.key), ['todos', 'prepared', 'sessions', 'events', 'runs', 'meetings', 'past']);
  const input = inputOf(qs[0], 'https://www.notion.so/abc');
  assert.deepEqual(input.data.data_source_urls, ['collection://t']);
  assert.match(input.data.query, /^SELECT \*, COUNT\(\*\) OVER \(\) AS "fetch_left" FROM "collection:\/\/t" WHERE \(.*\) AND "url" > \? ORDER BY "url" LIMIT 50$/);
  assert.deepEqual(input.data.params, ['2026-11-19 23:00:00', '2026-11-20', '2026-11-19 23:00:00', '2026-11-20', 'https://www.notion.so/abc']); // closed to-dos: 14 days back
  assert.deepEqual(inputOf(qs[6]).data.params, ['2026-10-29 23:00:00', '2026-10-30', '2026-11-19 23:00:00', '2026-11-20', '']); // done before that: from 35 days back
  assert.deepEqual(inputOf(qs[1]).data.params, [''], 'the first page starts before every url');
  for (const q of [...qs, rowQuery('s', 'x'), actionQuery('s', 'x')]) {
    assert.equal((inputOf(q).data.query.match(/\?/g) || []).length, q.params.length + 1, `${q.key}: one value bound per ?`);
    assert.match(inputOf(q).data.query, /AND "url" > \? ORDER BY "url" LIMIT 50$/, `${q.key}: paged by url, so a row leaving the set between pages shifts nothing`);
  }
});

test('reading one row back by its id, whatever the url looks like, and a created row by its Action ID', () => {
  const id = '0123456789abcdef0123456789abcdef';
  for (const url of [`https://www.notion.so/${id}`, `https://app.notion.com/p/${id}`, 'https://www.notion.so/01234567-89ab-cdef-0123-456789abcdef']) assert.ok(rowQuery('s', id).test({ url }), url);
  assert.ok(!rowQuery('s', id).test({ url: `https://www.notion.so/${'f'.repeat(32)}` }));
  assert.ok(actionQuery('s', 'page-1').test({ 'Action ID': 'page-1', State: 'Running' }), 'found whatever the row became since');
  assert.ok(!actionQuery('s', 'page-1').test({ 'Action ID': 'page-2' }) && !actionQuery('s', 'page-1').test({}));
  assert.deepEqual(inputOf(actionQuery('collection://s', 'page-1')).data.params, ['page-1', '']);
});

test('finding 9: the window\'s edges are local days: a time inside them in Berlin is read, whatever its UTC date', () => {
  const qs = Object.fromEntries(queries(CFG, '2026-12-08').map((q) => [q.key, q]));
  assert.equal(midnight('2026-11-24'), '2026-11-23 23:00:00');
  const meeting = (v) => qs.meetings.test({ 'date:Start:start': v });
  assert.ok(meeting('2026-11-23 23:30:00Z'), '24 Nov 00:30 in Berlin is inside the 14 days back');
  assert.ok(!meeting('2026-11-23 22:30:00Z'), '23 Nov 23:30 in Berlin is not');
  assert.ok(meeting('2026-11-24') && !meeting('2026-11-23'), 'an all-day meeting by its day');
  assert.ok(meeting('2027-01-05 22:30:00Z') && !meeting('2027-01-05 23:30:00Z'), 'the far edge: up to 5 Jan, Berlin time');
  assert.ok(meeting('2027-01-05') && !meeting('2027-01-06'));
  assert.ok(!meeting('') && !meeting('soon'), 'nothing, or no date, is not inside');
  assert.ok(qs.todos.test({ Status: 'Done', 'date:Done at:start': '2026-11-23 23:30:00Z' }), 'a to-do closed at 00:30 on the first of its 14 days');
  assert.ok(!qs.todos.test({ Status: 'Done', 'date:Done at:start': '2026-11-23 22:30:00Z' }));
  assert.ok(qs.past.test({ Status: 'Done', 'date:Done at:start': '2026-11-02 23:30:00Z' }), 'done at 00:30 on the first of the 35 days: read for Progress');
  assert.ok(!qs.past.test({ Status: 'Done', 'date:Done at:start': '2026-11-02 22:30:00Z' }) && !qs.past.test({ Status: 'Not mine', 'date:Done at:start': '2026-11-10' }));
  // a done to-do with a day in the 35 is in one of the two reads, never both, wherever its day falls
  for (const day of ['2026-11-03', '2026-11-23', '2026-11-24', '2026-12-08']) { const r = { Status: 'Done', 'date:Done at:start': day }; assert.equal(Number(qs.todos.test(r)) + Number(qs.past.test(r)), 1, day); }
  assert.ok(qs.events.test({ Kind: 'Source activity', 'date:When:start': '2026-11-23 23:30:00Z' }));
  assert.ok(qs.sessions.test({ State: 'Finished', 'date:Updated at:start': '2026-11-23 23:30:00Z' }));
  assert.match(inputOf(qs.meetings).data.query, /datetime\("date:Start:start"\) >= datetime\(\?\)/);
});

test('finding 10: a malformed date in any row is read as no date, and the row reads safely or is skipped', () => {
  const bad = 'not a date', shownMeeting = raw.meetings.find((m) => m.RSVP !== 'Declined' && m['All day'] !== '__YES__' && m['date:Start:start'] > '2026-12-04T12');
  const todo = { ...raw.todos[0], 'date:Due:start': bad, 'date:Do on:start': '31/12', 'date:Snooze until:start': bad, 'date:Plan start:start': bad, 'Plan set by': 'Person', 'date:Created at:start': bad, createdTime: bad, 'date:Waiting since:start': bad };
  const P = toPage({
    todos: [todo, { ...raw.todos[14], 'date:Waiting since:start': bad }, { ...raw.todos[40], 'date:Done at:start': bad }],
    events: [{ ...raw.events[0], 'To-do': todo['To-do'] ?? JSON.stringify([todo.url]), 'date:When:start': bad }, { ...raw.events[0], 'To-do': JSON.stringify([todo.url]), 'date:When:start': '2026-12-03 10:00:00Z' }],
    prepared: [{ ...raw.prepared[0], 'To-do': JSON.stringify([todo.url]), 'date:Made at:start': bad, 'date:Expires at:start': bad }],
    sessions: [{ ...raw.sessions[0], 'To-do': JSON.stringify([todo.url]), 'date:Updated at:start': bad }],
    meetings: [{ ...raw.meetings[0], 'date:Start:start': bad }, { ...shownMeeting, 'date:End:start': bad }],
  }, { person: PERSON });
  const t = P.items.find((x) => x.id === pageId(todo.url));
  assert.ok(t && t.due === null && t.day === null && !t.snz && t.slot === null && t.seen === null);
  assert.equal(t.trail.length, 1, 'the event with a bad time is skipped, the good one kept');
  assert.equal(t.start.kind, 'message', 'a draft with a bad time is still the draft');
  // the meeting with a bad end is kept, at its start, half an hour long; the one with a bad start is dropped
  const kept = [...P.days, ...P.ahead].flatMap((d) => d.meetings.map((m) => ({ ...m, day: d.key })));
  assert.deepEqual(kept.map((m) => [m.title, m.day]), [[shownMeeting.Title, shownMeeting['date:Start:start'].slice(0, 10)]], 'exactly the meeting whose start is good, on its day');
  assert.equal(kept[0].e - kept[0].s, 30);
});

test('finding 12: an agent session shows its own state, and its result where its label is', () => {
  const t = raw.todos.find((r) => r.Title === 'Generate the token documentation');
  const s = (State, Result = null) => ({ ...raw.sessions[0], url: `https://www.notion.so/${'5'.repeat(31)}${State.length}`, State, Result });
  const P = toPage({ todos: [t], sessions: [s('Running'), s('Needs you'), s('Finished', 'Docs written, PR 14'), s('Failed', 'Ran out of time')] }, { person: PERSON });
  assert.deepEqual(P.items[0].kids.map((k) => [k.state, k.label]), [['flight', 'Write token docs'], ['waiting', 'Write token docs'], ['done', 'Write token docs: Docs written, PR 14'], ['todo', 'Write token docs: Ran out of time']]);
});

/* ---------- writes ---------- */
let uid = 0;
const CTX = { person: PERSON, nowIso: '2026-12-04T08:40:00.000Z', uid: () => `id-${++uid}`, ds: { events: 'ev-ds', sessions: 'se-ds' }, locked: () => [], session: () => null };
const clone = (x) => structuredClone(x);
/** One change, as the page makes it (main.js), and the writes it sends. */
function change(title, mutate, ctx = CTX) { const before = clone(D.items), after = clone(D.items), t = after.find((x) => x.title === title); mutate(t); return { ops: toWrites(before, after, ctx), t, before, after }; }
const props = (ops, tool = 'notion-update-page') => ops.filter((o) => o.tool === tool).map((o) => o.input.properties ?? o.input.pages[0].properties);
const event = (ops) => ops.find((o) => o.input.parent?.data_source_id === 'ev-ds')?.input.pages[0].properties;

test('1. ticked done, set to a state, not mine: Status, Done at, the lock, and one event', () => {
  const { ops, t } = change('Tidy the icon set', (x) => { x.done = 'Done'; });
  assert.equal(ops.length, 2);
  assert.equal(ops[0].input.page_id, t.n.url);
  const [p] = props(ops);
  assert.equal(p.Status, 'Done'); assert.equal(p['date:Done at:start'], CTX.nowIso); assert.equal(p['date:Done at:is_datetime'], 1);
  assert.deepEqual(JSON.parse(p['Person-locked fields']), ['Status']);
  const e = event(ops);
  assert.equal(e.Kind, 'Person edit'); assert.equal(e.Who, PERSON); assert.deepEqual(e['To-do'], [t.n.url]); assert.match(e['Action ID'], /^page-id-\d+$/); assert.equal(e.What, 'Marked done');
  assert.notEqual(e['Action ID'], event(change('Tidy the icon set', (x) => { x.done = 'Done'; }).ops)['Action ID'], 'every event has its own Action ID');
  assert.equal(props(change('Tidy the icon set', (x) => { x.state = 'flight'; }).ops)[0].Status, 'In flight');
  const gone = props(change('Tidy the icon set', (x) => { x.gone = true; }).ops)[0];
  assert.equal(gone.Status, STATUS.gone); assert.ok(gone['date:Done at:start']);
});

test('a rename writes the title and locks nothing; one the person typed and deleted is Not mine, and its event says so', () => {
  const { ops } = change('Tidy the icon set', (x) => { edit.rename(x, 'Tidy the icons'); }), [p] = props(ops);
  assert.equal(p.Title, 'Tidy the icons'); assert.ok(!('Person-locked fields' in p) && !('Status' in p)); assert.equal(event(ops).What, 'Renamed');
  const off = change('Tidy the icon set', (x) => { edit.remove(x); }).ops;
  assert.equal(props(off)[0].Status, STATUS.gone); assert.equal(event(off).What, 'Deleted on the page');
  const back = change('Tidy the icon set', (x) => { edit.remove(x); edit.putBack(x); });
  assert.deepEqual(back.ops, [], 'deleted and put back before it was saved: nothing to write');
});

test('a shortfall is a source; a semicolon inside its cause starts no other', () => {
  const run = (what) => forTests.runOf([{ What: what, 'date:When:start': '2026-12-04T07:55:00.000Z', 'date:When:is_datetime': 1 }]).missed;
  assert.deepEqual(run('+0 new, 1 source errors · read: slack 15/15 channels; errors: slack mention searches (nothing back for today; window covered by channel reads)'), ['Slack']);
  assert.deepEqual(run('+0 new, 2 source errors · read: slack 9/15 channels; errors: slack 6 channels (channel_not_found); calendar (timeout)'), ['Slack', 'Calendar']);
});

test('two colleagues with one first name: each keeps their own face and name', () => {
  const r = clone(raw), t = r.todos.find((x) => x.Title === 'Tidy the icon set'), other = ['Lea', 'Lind'].join(' '); t.People = JSON.stringify(['Lea Okafor', other, 'Lea', 'Théo Lind']);
  const P = toPage(r, { person: PERSON, directory: { Lea: { name: 'Lea Okafor', img: 'data:,lea' }, Teddy: { name: 'Theo Lind', img: 'data:,theo' } } });
  assert.deepEqual(P.items.find((x) => x.title === 'Tidy the icon set').people, ['Lea', other, 'Teddy']);
  assert.ok(P.people.Lea && P.people.Teddy && !P.people[other]);
});

test('two colleagues with one first name and no directory: each is named in full; alone, by the first name', () => {
  const r = clone(raw), t = r.todos.find((x) => x.Title === 'Tidy the icon set'), other = ['Lea', 'Lind'].join(' '); t.People = JSON.stringify(['Lea Okafor', other, 'Juno Brandt']);
  assert.deepEqual(toPage(r, { person: PERSON, directory: {} }).items.find((x) => x.title === 'Tidy the icon set').people, ['Lea Okafor', other, 'Juno']);
});

test('a colleague with the owner’s first name is not the owner: their work shows, and the owner never gets their face', () => {
  const r = clone(raw), t = r.todos.find((x) => x.Title === 'Tidy the icon set'), other = [PERSON.split(' ')[0], 'Lind'].join(' '), key = PERSON.split(' ')[0]; t.People = JSON.stringify([other, PERSON]);
  const P = toPage(r, { person: PERSON, directory: { [key]: { name: other, img: 'data:,other' } } });
  assert.deepEqual(P.items.find((x) => x.title === 'Tidy the icon set').people, [key]);
  assert.equal(P.people[key].name, other); assert.equal(P.me, PERSON);
});

test('undo writes the old values back', () => {
  const before = clone(D.items), done = clone(D.items); done.find((x) => x.title === 'Tidy the icon set').done = 'Done';
  const [p] = props(toWrites(done, before, CTX));
  assert.equal(p.Status, 'Not started'); assert.equal(p['date:Done at:start'], null);
  assert.deepEqual(toWrites(before, clone(before), CTX), [], 'no change, no write');
});

test('2. snooze: the time and the state it had; waking clears both; a wake reason is cleared once seen', () => {
  const { ops } = change('Tidy the icon set', (x) => { x.snz = { day: '2026-12-11', min: 14 * 60 }; });
  const [p] = props(ops);
  assert.equal(p['date:Snooze until:start'], new Date(2026, 11, 11, 14).toISOString()); assert.equal(p['State before snooze'], 'Not started');
  assert.equal(p.Status, undefined, 'snooze is not a state');
  const [w] = props(change('Revisit the colour audit', (x) => { x.snz = null; }).ops);
  assert.equal(w['date:Snooze until:start'], null); assert.equal(w['State before snooze'], null);
  const wake = clearWake({ ...byTitle('Tidy the icon set') }, CTX.nowIso);
  assert.equal(wake.input.properties['Wake reason'], null);
});

test('3. marked sent: Waiting on whom since now, the draft used; dismissing a draft', () => {
  // main.js, main(): a message marked sent
  const { ops, t } = change('Reply to Lea on the onboarding copy', (x) => { const s = x.start; x.state = 'waiting'; x.waitingOn = s.to; x.acted = `Sent · waiting on ${s.to}`; x.start = { kind: 'do', label: 'Waiting for', text: `${s.to} to answer`, act: 'They replied' }; });
  const [todoP, prepP] = props(ops);
  assert.equal(todoP.Status, 'Waiting'); assert.equal(todoP['Waiting on'], 'Lea'); assert.equal(todoP['date:Waiting since:start'], CTX.nowIso);
  assert.deepEqual(JSON.parse(todoP['Person-locked fields']), ['Status', 'Waiting on']);
  assert.equal(ops[1].input.page_id, byTitle(t.title).start.prep); assert.equal(prepP.State, 'Used'); assert.equal(prepP['date:Used at:start'], CTX.nowIso);
  const back = toWrites(clone(D.items).map((x) => (x.id === t.id ? t : x)), clone(D.items), CTX);
  assert.equal(props(back)[1].State, 'Ready', 'undo puts the draft back');
  const [dis] = props(change('Answer Juno about the chart colours', (x) => { x.start = { ...x.start, dismissed: true }; }).ops);
  assert.equal(dis.State, 'Dismissed');
});

test('3b. a message carries its route when Send to holds a valid one; none, or a refused one, leaves it Copy only', () => {
  const j = byTitle('Answer Juno about the chart colours');
  assert.deepEqual(j.start.route, { via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100', outside: false, name: '#charts-squad' });
  assert.equal(byTitle('Nudge Sam about the hiring brief').start.route, null, 'no Send to: no route, and no Slack link makes one');
  assert.deepEqual(byTitle('Book the table for the birthday dinner').start.route, { via: 'gmail', mode: 'new', to: ['bookings@example.com'], cc: [], subject: 'Table for six on Saturday', message: null, thread: null, outside: true });
  const { ops } = change(j.title, (x) => { const s = x.start; x.state = 'waiting'; x.waitingOn = s.to; x.start = { kind: 'do', label: 'Waiting for', text: `${s.to} to answer`, act: 'They replied' }; });
  assert.equal(props(ops)[1].State, 'Used');
  assert.match(JSON.stringify(ops.at(-1).input), /Marked sent to Juno/);
});

test('3c. a time blocked in Google Calendar from the page: kept on the to-do, the time the owner\'s; the event read back is not drawn twice', () => {
  const r = byTitle('Prep the roadmap check-in');
  assert.deepEqual(r.block, { id: 'ev-block-roadmap-prep', url: 'https://calendar.google.com/calendar/event?eid=example-roadmap-prep' });
  assert.equal(byTitle('Check the FAQ draft').block, undefined);
  const focus = [...D.days, ...D.ahead].flatMap((d) => d.focus.map((f) => f.title));
  assert.ok(!focus.includes('Prep the roadmap check-in') && focus.includes('Focus time'), 'the block is drawn as its to-do, other focus time as focus');
  // the to-do closed, its event is the person's focus time again
  const closedRaw = { ...windowed(), todos: windowed().todos.map((x) => (x.Title === 'Prep the roadmap check-in' ? { ...x, Status: 'Done', ...{ 'date:Done at:start': '2026-12-04T09:00:00+01:00' } } : x)) };
  assert.ok(toPage(closedRaw, { person: PERSON }).days.flatMap((d) => d.focus.map((f) => f.title)).includes('Prep the roadmap check-in'));
  // blocked from a suggestion: the time becomes the owner's (locked), the event is kept, and the Events line says so
  const { ops } = change('Check the FAQ draft', (x) => { x.slot = { day: '2026-12-07', s: 600, e: 630, set: true }; x.day = '2026-12-07'; x.block = { id: 'ev-1', url: 'https://calendar.google.com/calendar/event?eid=1' }; });
  const p = props(ops)[0];
  assert.equal(p['Plan set by'], 'Person'); assert.equal(p['Calendar block ID'], 'ev-1'); assert.equal(p['Calendar block URL'], 'https://calendar.google.com/calendar/event?eid=1');
  assert.ok(JSON.parse(p['Person-locked fields']).includes('Plan'));
  assert.match(JSON.stringify(ops.at(-1).input), /Blocked 2026-12-07 10:00–10:30 in Google Calendar from the page/);
  assert.equal(change('Check the FAQ draft', x => { x.block = { id: null, url: null }; }).ops.length, 0);
  assert.equal(change('Prep the roadmap check-in', x => { x.block = null; }).ops.length, 0);
  const moved = windowed();
  const event = moved.meetings.find(m => m['Event ID'] === r.block.id);
  event['date:Start:start'] = '2026-12-04T17:00:00';
  event['date:End:start'] = '2026-12-04T17:30:00';
  const page = toPage(moved, { person: PERSON });
  assert.equal(page.items.find(x => x.id === r.id).blockTime.s, 1020);
  assert.ok(page.days[0].focus.some(f => f.s === 1020));
  event.Kind = 'Meeting';
  assert.ok(toPage(moved, { person: PERSON }).days[0].meetings.some(f => f.s === 1020));
});

test('4. marked started: In flight, and a Sessions row started by the person', () => {
  const { ops, t } = change('Audit the spacing tokens', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.startedIn = 'Claude Code'; x.acted = 'Started · in flight'; });
  assert.equal(props(ops)[0].Status, 'In flight');
  const s = ops.find((o) => o.input.parent?.data_source_id === 'se-ds');
  assert.equal(s.key, `session:${t.id}`);
  const { 'Action ID': aid, ...rest } = s.input.pages[0].properties;
  assert.match(aid, /^page-id-\d+$/, 'a session carries its own Action ID, to be found by it');
  assert.notEqual(aid, ops.find((o) => o.event).input.pages[0].properties['Action ID']);
  assert.deepEqual(rest, { Label: t.title, 'To-do': [t.n.url], Tool: 'Claude Code', State: 'Started', 'Started by': 'Person', 'date:Updated at:start': CTX.nowIso, 'date:Updated at:is_datetime': 1 });
  for (const [where, tool] of [[null, 'Other'], ['Cursor', 'Cursor'], ['the runner', 'Other']]) {
    const s2 = change('Audit the spacing tokens', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.startedIn = where; }).ops.find((o) => o.input.parent?.data_source_id === 'se-ds');
    assert.equal(s2.input.pages[0].properties.Tool, tool, 'a tool the page was not told, or the record does not list, is Other');
  }
  const undo = toWrites(clone(D.items).map((x) => (x.id === t.id ? t : x)), clone(D.items), { ...CTX, session: () => 'session-page' });
  assert.deepEqual([undo[1].input.page_id, undo[1].input.properties.State], ['session-page', 'Failed']);
});

test('finding 11: starting from a brief marks the brief used; undoing it puts the brief back', () => {
  const { ops, t } = change('Audit the spacing tokens', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.acted = 'Started · in flight'; });
  const brief = byTitle('Audit the spacing tokens').start.prep;
  const used = ops.find((o) => o.input.page_id === brief)?.input.properties;
  assert.equal(used?.State, 'Used'); assert.equal(used['date:Used at:start'], CTX.nowIso);
  const undo = toWrites(clone(D.items).map((x) => (x.id === t.id ? t : x)), clone(D.items), CTX);
  const back = undo.find((o) => o.input.page_id === brief)?.input.properties;
  assert.equal(back?.State, 'Ready'); assert.equal(back['date:Used at:start'], null);
});

test('finding 3: a wait put back keeps the time it began; a message sent on a waiting to-do starts it again', () => {
  const W = 'Get the legal wording for the banner', since = byTitle(W).waitingSince;
  assert.ok(since && since < CTX.nowIso, 'the record\'s Waiting since is read onto the to-do');
  // main.js, RUN.replied; then Undo, which saves the old snapshot back
  const { before, after } = change(W, (x) => { x.state = 'todo'; x.waitingOn = null; x.waitingSince = null; x.acted = null; });
  const [p] = props(toWrites(after, before, CTX));
  assert.equal(p.Status, 'Waiting'); assert.equal(p['date:Waiting since:start'], since, 'Undo writes the time it began, not now');
  // a nudge drafted for a to-do already waiting, then marked sent (main.js, main())
  const items = clone(D.items), w = items.find((x) => x.title === W);
  w.start = { kind: 'message', label: 'Nudge', text: 'Any news?', act: 'Copy nudge', then: 'Mark sent', to: 'Noor', prep: 'prep-nudge' };
  const sent = clone(items), s = sent.find((x) => x.title === W);
  Object.assign(s, { state: 'waiting', waitingOn: 'Noor', waitingSince: '2026-12-04T08:39:59.000Z', acted: 'Sent · waiting on Noor', start: { kind: 'do', label: 'Waiting for', text: 'Noor to answer', act: 'They replied' } });
  const [q] = props(toWrites(items, sent, CTX));
  assert.equal(q['date:Waiting since:start'], CTX.nowIso, 'sent now: the wait starts now'); assert.equal(q['Waiting on'], 'Noor');
  const [r] = props(toWrites(sent, items, CTX));
  assert.equal(r['date:Waiting since:start'], since, 'and undoing the send puts the earlier wait back');
});

test('finding 6: each to-do\'s own write is marked, and its event follows it', () => {
  const before = clone(D.items), after = clone(D.items);
  for (const x of after.filter((y) => ['Tidy the icon set', 'Check the FAQ draft'].includes(y.title))) x.slot = { day: '2026-12-07', s: 600, e: 660, set: true };
  const ops = toWrites(before, after, CTX);
  assert.deepEqual(ops.map((o) => [o.main ? 'main' : o.event ? 'event' : 'other', o.todo === ops[0].todo ? 1 : 2]), [['main', 1], ['event', 1], ['main', 2], ['event', 2]]);
});

test('5. a plan: a time dragged or chosen, by the person, on its day', () => {
  const { ops } = change('Tidy the icon set', (x) => { x.slot = { day: '2026-12-07', s: 600, e: 660, set: true }; x.day = '2026-12-07'; x.ready = false; });
  const [p] = props(ops);
  assert.equal(p['date:Plan start:start'], new Date(2026, 11, 7, 10).toISOString()); assert.equal(p['date:Plan end:start'], new Date(2026, 11, 7, 11).toISOString());
  assert.equal(p['Plan set by'], 'Person'); assert.equal(p['date:Do on:start'], '2026-12-07'); assert.equal(p['date:Do on:is_datetime'], 0);
  assert.deepEqual(JSON.parse(p['Person-locked fields']), ['Plan', 'Do on']);
  const [none] = props(change('Tidy the icon set', (x) => { x.slot = null; x.day = null; }).ops);
  assert.equal(none['date:Do on:start'], null);
  const read = toPage({ todos: [{ ...raw.todos[11], 'date:Plan start:start': p['date:Plan start:start'], 'date:Plan end:start': p['date:Plan end:start'], 'Plan set by': 'Person' }] }, { person: PERSON });
  assert.deepEqual(read.items[0].slot, { day: '2026-12-07', s: 600, e: 660, set: true }, 'and it reads back as the same slot');
});

test('6. edits to priority, area, type, due day, estimate: each locks its field; locks already held are kept', () => {
  const { ops } = change('Tidy the icon set', (x) => { x.pri = 'high'; x.area = 'Website'; x.type = 'Review'; x.dueOn = '2026-12-10'; x.est = 25; });
  const [p] = props(ops);
  assert.deepEqual([p.Priority, p.Area, p.Type, p['date:Due:start'], p.Estimate], ['High', 'Website', 'Review', '2026-12-10', 25]);
  assert.deepEqual(JSON.parse(p['Person-locked fields']), ['Priority', 'Area', 'Type', 'Estimate', 'Due']);
  const kept = props(toWrites(clone(D.items), clone(D.items).map((x) => (x.title === 'Tidy the icon set' ? { ...x, pri: 'low' } : x)), { ...CTX, locked: () => ['Plan'] }))[0];
  assert.deepEqual(JSON.parse(kept['Person-locked fields']), ['Plan', 'Priority']);
});

test('finding 2: a change of state never starts or cancels a session; only Mark started, Undo and Put back do', () => {
  const T = 'Audit the spacing tokens', items = clone(D.items), x = items.find((y) => y.title === T);
  Object.assign(x, { state: 'flight', flightBy: 'you' }); // started by the person on this page
  for (const state of ['waiting', 'todo']) {
    const after = clone(items); Object.assign(after.find((y) => y.title === T), { state }); // main.js: the menu leaves flightBy
    const ops = toWrites(items, after, { ...CTX, session: () => 'session-page' });
    assert.deepEqual(ops.filter((o) => o.input.page_id === 'session-page' || o.input.parent?.data_source_id === 'se-ds' || o.input.page_id === x.start.prep), [], `set to ${state}: no session or brief write`);
    assert.equal(props(ops)[0].Status, STATUS[state]);
  }
  // a cancel is sent only while the session is still the page's own Started with no result, and its brief goes back
  // with it (the source reads both rows first and leaves one that has moved on: save-checks.mjs, fourth review A)
  const undone = clone(items); Object.assign(undone.find((y) => y.title === T), { state: 'todo', flightBy: null });
  const ops = toWrites(items, undone, { ...CTX, session: () => 'session-page' });
  assert.deepEqual(ops.map((o) => o.input.page_id ?? 'event'), [x.n.url, 'session-page', x.start.prep, 'event']);
  assert.deepEqual([ops[1].need, ops[1].cancel, ops[2].need, ops[2].withCancel], [{ State: 'Started', Result: null }, true, { State: 'Used' }, true]);
});

test('each update names the data source of its row, for reading it back', () => {
  const ds = { events: 'ev-ds', sessions: 'se-ds', todos: 'to-ds', prepared: 'pr-ds' };
  const { ops } = change('Audit the spacing tokens', (x) => { x.state = 'flight'; x.flightBy = 'you'; }, { ...CTX, ds });
  assert.deepEqual(ops.map((o) => o.ds ?? null), ['to-ds', null, 'pr-ds', null]);
});

test('finding 1: a to-do closed in the window is read as closed (ended), to show it so when it is in focus', () => {
  const t = raw.todos.find((r) => r.Status === 'Done' && r['date:Done at:start']), g = { ...raw.todos[0], url: `https://www.notion.so/${'9'.repeat(32)}`, Status: 'Not mine', 'date:Done at:start': '2026-12-04 08:00:00Z' };
  const P = toPage({ todos: [t, g, raw.todos[0]] }, { person: PERSON });
  const [d, n] = [pageId(t.url), pageId(g.url)].map((id) => P.ended.find((x) => x.id === id));
  assert.ok(d.done && d.ended && !d.gone && d.n.status === 'Done' && d.state === 'todo', 'done, reopened to Not started');
  assert.ok(n.gone && n.ended && n.n.status === 'Not mine');
  assert.ok(!P.items.some((x) => x.id === d.id || x.id === n.id), 'and not among the open ones');
  const [p] = props(toWrites([d], [{ ...d, done: null, ended: false }], CTX));
  assert.equal(p.Status, 'Not started'); assert.equal(p['date:Done at:start'], null, 'reopening clears Done at');
});

test('what the pup brings: the last run from its heartbeat, and when each row was written', () => {
  const data = toPage(windowed(), { person: PERSON });
  assert.equal(data.run.time, '07:55', 'the newest Automation run row, not the evening before');
  assert.deepEqual(data.run.missed, [], 'a run that read everything misses nothing');
  const beat = (what, when = '2026-12-04T06:55:00.000Z') => [{ Kind: 'Automation run', What: what, 'date:When:start': when }];
  assert.deepEqual(runOf(beat('+2 new, 0 updated, 2 source errors · read: slack 9/15 channels; calendar 0 events; errors: slack 6 channels (channel_not_found); calendar (timeout)')).missed, ['Slack', 'Calendar'], 'each shortfall by its source');
  assert.deepEqual(runOf(beat('+0 new, 1 source errors · read: slack 15/15 channels')).missed, ['A source'], 'errors counted but not named are still said');
  assert.equal(runOf([]), null, 'a record no run has written to has none');
  assert.equal(runOf(beat('+0 new')).prev, null, 'one run has none before it');
  assert.equal(runOf([...beat('+1 new', '2026-12-03T16:55:00.000Z'), ...beat('+0 new'), ...beat('+2 new', '2026-12-02T06:55:00.000Z')]).prev, '2026-12-03T16:55:00.000Z', 'the run before the newest: what came after it, the newest brought');
  assert.ok(data.items.every((t) => t.fx && 'came' in t.fx && 'news' in t.fx), 'every to-do carries when it came and its latest activity');
  const closedByRun = data.closed.filter((x) => x.at);
  assert.equal(closedByRun.length, 2, 'only the two the automation closed carry its time');
  // the row's own creation time is what counts as its arrival: Created at is the source's time, often days before
  const row = { ...windowed().todos[0], createdTime: '2026-12-04 06:55:00Z', 'date:Created at:start': '2026-11-30T09:00:00.000Z' };
  assert.equal(todoOf(row).came, '2026-12-04T06:55:00Z');
  assert.equal(todoOf(row).created, '2026-11-30T09:00:00.000Z');
});

test('an area\'s sticker is one emoji of text: markup or a sentence written into the record never reaches the page', () => {
  assert.equal(oneMark('🧭'), '🧭');
  assert.equal(oneMark(' 🧭 and more words'), '🧭');
  assert.equal(oneMark('👩‍💻'), '👩‍💻'); // one emoji of several code points stays whole
  assert.equal(oneMark('<img src=x onerror=alert(1)>'), '');
  assert.equal(oneMark('"><b>bold</b>'), '');
  assert.equal(oneMark('&amp;'), '');
  assert.equal(oneMark(''), '');
  assert.equal(oneMark(null), '');
});

test('an area\'s sticker when its rows disagree: the one most open rows carry, else most rows; whatever order they are read in or which was changed last', () => {
  const url = (n) => `https://www.notion.so/${String(n).padStart(32, '0')}`;
  const row = (n, area, sticker, more = {}) => ({ url: url(n), Title: `To-do ${n}`, Status: 'Not started', Area: area, 'Area sticker': sticker, 'date:Created at:start': '2026-11-20T09:00:00+01:00', 'date:Last updated:start': `2026-12-0${n % 4 + 1}T10:00:00+01:00`, ...more });
  const done = { Status: 'Done', 'date:Done at:start': '2026-12-03T10:00:00+01:00' };
  const rows = [
    row(1, 'Billing', '💰'), row(2, 'Billing', '🧾'), row(3, 'Billing', '💳', { 'date:Last updated:start': '2026-12-04T08:00:00+01:00' }), row(4, 'Billing', null, { 'date:Last updated:start': '2026-12-04T09:00:00+01:00' }),
    row(5, 'Hiring', '👥', done), row(6, 'Hiring', '🤝', done), row(7, 'Hiring', '👥', done), row(8, 'Hiring', null),
    row(9, 'Legal', '⚖️', done), row(10, 'Legal', '📜', { ...done, 'date:Last updated:start': '2026-12-04T08:00:00+01:00' }),
    row(11, 'Website', null), row(12, 'Website', ''),
    row(15, 'Brand', '🎨', { 'date:Last updated:start': '2026-12-09T08:00:00+01:00' }), row(16, 'Brand', '🌐'), row(17, 'Brand', '🌐'), row(18, 'Brand', '🎨', done),
    row(13, 'Docs', '📖', { 'date:Last updated:start': null, 'date:Created at:start': '2026-12-01T09:00:00+01:00' }), row(14, 'Docs', '📚', { 'date:Last updated:start': null, 'date:Created at:start': '2026-12-02T09:00:00+01:00' }),
  ];
  const want = { Billing: '💳', Hiring: '👥', Legal: '📜', Website: null, Brand: '🌐', Docs: '📚' };
  const read = (todos, past = []) => toPage({ todos, past }, { person: PERSON }).areas;
  assert.deepEqual(read(rows), want, 'open rows as common: the one changed last; no open row with one: the most common; none: none; no update: by when it was made; one odd row changed last never turns the area (Brand)');
  assert.deepEqual(read([...rows].reverse()), want, 'read the other way round');
  assert.deepEqual(read(rows.filter((r) => r.Area !== 'Hiring'), rows.filter((r) => r.Area === 'Hiring' && r.Status === 'Done')), { ...want, Hiring: '👥' }, 'an area only earlier done work is in');
  assert.equal(read([row(1, 'Design system', null)])['Design system'], null, 'the record\'s sticker or none: a name becomes a picture in one place, the page\'s folders');
});

test('a to-do\'s team is its area\'s (`Area team`): read for the area whole and put on every to-do; absent from the record, nothing has one', () => {
  const url = (n) => `https://www.notion.so/${String(n).padStart(32, '0')}`;
  const row = (n, area, team, more = {}) => ({ url: url(n), Title: `To-do ${n}`, Status: 'Not started', Area: area, ...(team === undefined ? {} : { 'Area team': team }), 'date:Created at:start': '2026-11-20T09:00:00+01:00', 'date:Last updated:start': `2026-12-0${n % 4 + 1}T10:00:00+01:00`, ...more });
  const done = { Status: 'Done', 'date:Done at:start': '2026-12-03T10:00:00+01:00' };
  // a record made before the property: no row has it
  const before = toPage({ todos: [row(1, 'Billing'), row(2, 'Billing', undefined, done), row(3, null)], past: [row(4, 'Legal', undefined, { ...done, 'date:Done at:start': '2026-11-10T10:00:00+01:00' })] }, { person: PERSON });
  assert.deepEqual(before.teams, { Billing: null, Legal: null }, 'every area is read, and none has a team');
  assert.deepEqual([...before.items, ...before.ended, ...before.closed].map((x) => x.team), [null, null, null, null, null], 'every to-do, open, closed in the window and done earlier, has no team');
  assert.equal(todoOf(row(1, 'Billing')).team, null); assert.equal(todoOf(row(1, 'Billing', '  Harbour  ')).team, 'Harbour', 'the text as written, trimmed'); assert.equal(todoOf(row(1, 'Billing', '')).team, null);
  // the property present: on some rows of an area, disagreeing on others, on a row with no area
  const rows = [
    row(1, 'Billing', 'Harbour'), row(2, 'Billing', null), row(3, 'Billing', undefined, done), // written on one row only: the area's team all the same
    row(5, 'Hiring', 'Welcome Crew', done), row(6, 'Hiring', 'Harbour'), row(7, 'Hiring', 'Welcome Crew', done), // most rows say one, the open row another: the open rows decide
    row(9, 'Legal', 'Counsel'), row(10, 'Legal', 'Harbour', { 'date:Last updated:start': '2026-12-04T08:00:00+01:00' }), // as common: the one changed last
    row(11, 'Website', null), row(12, 'Website', ''),
    row(13, null, 'Harbour'), // a team with no area to belong to
  ];
  const past = [row(20, 'Archive', 'Lantern', { ...done, 'date:Done at:start': '2026-11-10T10:00:00+01:00' })];
  const want = { Billing: 'Harbour', Hiring: 'Harbour', Legal: 'Harbour', Website: null, Archive: 'Lantern' };
  const read = toPage({ todos: rows, past }, { person: PERSON });
  assert.deepEqual(read.teams, want);
  assert.deepEqual(toPage({ todos: [...rows].reverse(), past }, { person: PERSON }).teams, want, 'read the other way round');
  const teamOf = (n) => [...read.items, ...read.ended, ...read.closed].filter((x) => x.id === url(n).slice(-32)).map((x) => x.team);
  assert.deepEqual([teamOf(1), teamOf(2), teamOf(6), teamOf(11), teamOf(13)], [['Harbour'], ['Harbour'], ['Harbour'], [null], [null]], 'an open to-do carries its area\'s team, whatever its own row says; no area, no team');
  assert.deepEqual(teamOf(3), ['Harbour', 'Harbour'], 'one closed in the window: as the page holds it closed, and as Track progress counts it');
  assert.deepEqual([teamOf(5), teamOf(20)], [['Harbour', 'Harbour'], ['Lantern']], 'closed to-dos carry the area\'s team too, and one done before the window its own area\'s');
  // the made-up record, with and without the property (host/fixtures.mjs)
  assert.ok(D.items.length > 20 && [...D.items, ...D.closed].every((x) => x.team === null) && Object.values(D.teams).every((t) => t === null), 'the stand-in\'s ordinary record has no team anywhere');
  const teamed = fixtures(now(), { person: PERSON, teams: true }), T = toPage({ ...Object.fromEntries(queries(CFG, '2026-12-04').map((q) => [q.key, teamed[q.of || q.key].filter(q.test)])) }, { person: PERSON, readAt: '2026-12-04T09:35:00+01:00' });
  assert.deepEqual(T.teams, { 'Design system': 'Lighthouse', Dashboard: 'Lighthouse', Website: 'Boats & Kites', Planning: 'Orchard', 'Help centre': 'Night Owls', Hiring: 'Hiring', Feedback: 'Welcome Crew', Other: null });
  assert.ok(teamed.todos.some((r) => r.Area === 'Design system' && r['Area team'] === null) && T.items.filter((x) => x.area === 'Design system').length > 5 && T.items.filter((x) => x.area === 'Design system').every((x) => x.team === 'Lighthouse'), 'rows that leave the team out still belong to their area\'s');
  assert.deepEqual(T.items.map((x) => ({ ...x, team: null })), D.items, 'and nothing else about a to-do changes with the property');
});

test('a closed to-do carries the pull requests it shipped: done lines of kind pr with a link, nothing else', () => {
  assert.deepEqual(shippedOf(['pr | A | done | https://github.com/example/app/pull/1', 'pr | B | flight | https://github.com/example/app/pull/2', 'ticket | T | done | https://linear.app/x/1', 'pr | C | done | javascript:alert(1)', 'pr | D | done |']), [{ label: 'A', url: 'https://github.com/example/app/pull/1' }]);
});

test('impact: read from the To-dos property onto open and done to-dos, empty where the record has none', () => {
  assert.ok(D.closed.some((x) => x.impact === 'high') && D.closed.some((x) => x.impact === 'low') && D.closed.every((x) => [null, 'high', 'medium', 'low'].includes(x.impact)));
  assert.equal(D.closed.find((x) => x.title === 'One from four weeks back').impact, null);
  assert.equal(byTitle('Decide the empty state wording').impact, 'high');
  assert.equal(todoOf({ url: 'https://www.notion.so/x', Impact: ' medium ' }).impact, 'medium');
  assert.equal(todoOf({ url: 'https://www.notion.so/x', Impact: 'Huge' }).impact, null);
});

test('a done to-do for Track progress: who it was with, the tool it came through, where the automation closed it, and what it moved', () => {
  const shown = D.closed.filter((x) => x.moved);
  assert.deepEqual(shown.map((x) => [x.title, x.impact, x.moved.logo, x.moved.date === x.day, x.people.includes(x.moved.who), x.moved.person.startsWith(`${x.moved.who} `)]), [['Fix the tooltip delay', 'high', 'slack', true, true, true], ['Reply about the logo', 'high', 'slack', true, true, true], ['Decide the row heights', 'high', 'slack', true, true, true]], 'three whole lines of evidence, each naming one of the to-do\'s people; the one with parts missing is none');
  assert.match(shown[0].moved.headline, /^\w+ closed 4 support tickets after your fix\.$/); assert.match(shown[0].moved.url, /^https:\/\/example\.slack\.com\//);
  const today = D.closed.filter((x) => x.day === D.today);
  assert.ok(today.length && today.every((x) => x.closedIn === 'github'), 'closed by the automation today: its closing names the tool');
  assert.ok(D.closed.some((x) => !x.closedIn && x.entry), 'closed by the person: no closing tool, only the one it came through');
  assert.ok(D.closed.some((x) => x.people.length === 2) && D.closed.some((x) => !x.people.length) && D.closed.every((x) => !x.people.includes('Robin')));
  assert.equal(todoOf({ url: 'https://www.notion.so/x' }).reasons, null, 'a record without Field reasons reads as none');
  const table = D.closed.filter((x) => x.project === 'Table component');
  assert.ok(table.length >= 5 && table.every((x) => x.projectKind === 'Epic'), 'a done to-do names its project and the project\'s kind');
  assert.deepEqual(table.find((x) => x.title === 'Build the sortable header').links.map((l) => [l.label, l.logo]), [['#104 Sortable header', 'github'], ['#107 Sort arrows', 'github']], 'what it points at: its pull requests and tickets, then its links, once each');
  assert.deepEqual(table.find((x) => x.title === 'Write the table’s usage notes').links.map((l) => l.logo), ['notion', 'loom']);
  assert.ok(D.closed.some((x) => !x.project && !x.projectKind && Array.isArray(x.links)), 'a to-do in no project reads as none');
  const row = { url: 'https://www.notion.so/00000000000000000000000000000001', Title: 'Done with the owner on it', Status: 'Done', People: JSON.stringify([PERSON, 'Nora Reed']), 'date:Done at:start': '2026-12-03T10:00:00+01:00', Impact: 'High', 'Field reasons': `Moved: You shipped it. | ${PERSON} | 2026-12-03 | "Mine." | https://example.com/m` };
  const own = toPage({ todos: [row] }, { person: PERSON }).closed[0];
  assert.deepEqual([own.people, own.moved], [['Nora'], null], 'the owner is never among the people, nor the one who was moved');
  assert.equal(toPage({ todos: [], past: [{ ...row, Area: 'Old area', 'Area sticker': '🧭' }] }, { person: PERSON }).areas['Old area'], '🧭', 'an area only earlier done work is in keeps its sticker');
});

test('the working days behind: each one\'s meetings counted and its longest stretch free of them, 9:00 to 18:00', () => {
  assert.ok(D.met.length >= 9 && D.met.every((m) => m.day <= D.today && m.day >= '2026-11-21' && m.free >= 0 && m.free <= 540));
  assert.deepEqual(D.met.find((m) => m.day === '2026-12-04'), { day: '2026-12-04', n: 5, free: 150 });
  assert.ok(D.met.some((m) => m.n === 1 && m.free >= 120), 'a quiet day before this week: the stand-up alone');
});

test('the to-do, its activity and meeting notes keep the destination of an inline Notion link', () => {
  const target = 'https://www.notion.so/example/notes?a=1&b=2';
  const mention = '<mention-page url="https://www.notion.so/example/notes?a=1&amp;b=2">Notes</mention-page>';
  const linked = '[Notes](' + target + ')';
  const row = { ...raw.todos.find(r => r.Title === 'Tidy the icon set'), Links: 'Minutes | ' + mention };
  const event = { ...raw.events.find(e => e.Kind === 'Source activity'), 'To-do': JSON.stringify([row.url]), 'userDefined:URL': linked };
  const meetings = windowed().meetings.map(r => ({ ...r, 'Notes URL': mention }));
  const page = toPage({ todos: [row], events: [event], meetings }, { person: PERSON });
  assert.equal(page.items[0].links[0]?.url, target);
  assert.equal(page.items[0].trail[0]?.url, target);
  assert.equal(page.days[0].meetings[0].cal.notes, target);
  assert.equal(relatedOf(['doc | Notes | done | ' + linked])[0].url, target);
  assert.deepEqual(linksOf(['Unsafe | [bad](http://example.com)', 'Missing | Notes']), []);
  assert.deepEqual(linksOf([linked, mention]).map(l => l.label), ['Notes', 'Notes']);
  for (const ambiguous of [linked + linked, mention + ' and ' + mention, linked + '(v2)']) {
    assert.deepEqual(linksOf(['Notes | ' + ambiguous]), []);
    const repaired = mendLinks({ Links: 'Notes | ' }, { Links: 'Notes | ' + ambiguous });
    assert.deepEqual(linksOf([repaired.Links]), [], 'a lookup must not choose one of several targets');
  }
});

test('a link Notion turned into a mention: the line SQL gives without its URL is found, and the fetch gives the URL back', () => {
  const sql = { url: 'https://www.notion.so/x', Links: 'Release notes | \nDesign | https://www.figma.com/design/x', 'Related work': 'pr | #12 Table density | waiting | Table density' };
  assert.equal(lostLink(sql), true);
  assert.equal(lostLink({ Links: 'Meeting notes' }), true, 'the list returned just the label, without its separator');
  assert.equal(lostLink({ Links: 'https://example.com/notes' }), false, 'a bare link already has its target');
  assert.equal(lostLink({ Links: '[Meeting notes](https://example.com/notes)' }), false, 'a complete inline link needs no lookup');
  assert.equal(lostLink({ Links: '' }), false, 'no links on the record');
  const mixed = { Links: 'Spec | https://www.notion.so/s\nPlanning notes', 'Related work': 'ticket | PUP-1 | todo | https://linear.app/x/1' };
  assert.equal(lostLink(mixed), true, 'a second line can lose a URL and the separator');
  const unchanged = mendLinks(mixed, { Links: mixed.Links });
  assert.deepEqual(linksOf(unchanged.Links.split('\n')).map(l => l.url), ['https://www.notion.so/s'], 'a label is never used as a URL');
  const fetched = { Links: 'Release notes | <mention-page url="https://www.notion.so/example/release\\_notes">December release note</mention-page><br />Design | https://www.figma.com/design/x', 'Related work': 'pr | #12 Table density | waiting | [Table density](https://github.com/example/kit/pull/12)' };
  const m = mendLinks(sql, fetched);
  assert.equal(m.Links, 'Release notes | https://www.notion.so/example/release_notes\nDesign | https://www.figma.com/design/x');
  assert.equal(m['Related work'], 'pr | #12 Table density | waiting | https://github.com/example/kit/pull/12');
  assert.deepEqual(linksOf(m.Links.split('\n')).map((l) => l.url), ['https://www.notion.so/example/release_notes', 'https://www.figma.com/design/x']);
  assert.equal(mendLinks(sql, {}).Links, sql.Links, 'a property the fetch does not hold stays as SQL gave it');
  assert.equal(mendLinks({ Links: 'A | ' }, { Links: '<mention-page url="https://www.notion.so/p">Page</mention-page>' }).Links, 'Page | https://www.notion.so/p', 'a bare mention keeps its words as the label');
  // the form first seen on a real record on 17 Dec 2026: a shorter tag, and the bar escaped
  const now = mendLinks({ Links: 'Meeting note | Weekly' }, { Links: 'Meeting note \\| <mention url="https://app.notion.com/p/0123">Weekly</mention>' });
  assert.equal(now.Links, 'Meeting note | https://app.notion.com/p/0123');
  assert.equal(lostLink(now), false);
  assert.equal(mendLinks({ Links: 'List | ' }, { Links: 'List | <mention-database url="https://app.notion.com/p/0123">Notes</mention-database>' }).Links, 'List | https://app.notion.com/p/0123');
  for (const other of ['<mention url="user://1">Juno</mention>', '<mention url="https://www.notion.so/p">Page</mention-page>', '<mention-user url="https://www.notion.so/p">Juno</mention-user>'])
    assert.deepEqual(linksOf([mendLinks({ Links: 'A | ' }, { Links: `A | ${other}` }).Links]), [], other);
});

test('started in an agent from the foot of a to-do with a prep sheet: a session is made, and the prep stays ready to read', () => {
  const { ops, t } = change('Prep the roadmap check-in', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.acted = 'Started · in flight'; });
  assert.ok(ops.some((o) => o.input.parent?.data_source_id === 'se-ds'), 'a Sessions row');
  assert.ok(!ops.some((o) => o.input.page_id === t.start.prep), 'no write to the prep sheet');
});

test('a to-do added in Quick action: one create in To-dos, the person\'s own, read back as the page showed it', () => {
  const op = addTodo({ title: '  Send the deck  ', due: '2026-12-11', doOn: '2026-12-07' }, { nowIso: '2026-12-04T08:40:11.000Z', uid: () => 'abc', ds: { todos: 't' } });
  const p = op.input.pages[0].properties;
  assert.equal(op.tool, 'notion-create-pages'); assert.equal(op.input.parent.data_source_id, 't'); assert.equal(op.find, 'fetch:abc');
  assert.deepEqual({ Title: p.Title, Status: p.Status, Origin: p.Origin, Source: p.Source, Side: p.Side, key: p['External key'] }, { Title: 'Send the deck', Status: 'Not started', Origin: 'Self-started', Source: 'Manual', Side: 'Work', key: 'fetch:abc' });
  assert.equal(p['date:Created at:start'], '2026-12-04T08:40:11.000Z'); assert.equal(p['date:Created at:is_datetime'], 1, 'Created at is a full datetime');
  assert.equal(p['date:Last updated:start'], '2026-12-04T08:40:11.000Z'); assert.equal(p['date:Last updated:is_datetime'], 1);
  assert.equal(p['date:Due:start'], '2026-12-11'); assert.equal(p['date:Due:is_datetime'], 0);
  assert.equal(p['date:Do on:start'], '2026-12-07'); assert.equal(p['date:Do on:is_datetime'], 0);
  assert.deepEqual(list(p['Person-locked fields']), ['Due', 'Do on'], 'the days the person typed are theirs');
  for (const k of ['Estimate', 'Effort', 'Who can do it', 'Area', 'Type', 'Priority', 'Action ID']) assert.ok(!(k in p), `${k} is left for the agent`);
  const bare = addTodo({ title: 'Call Sam' }, { nowIso: '2026-12-04T08:40:00.000Z', uid: () => 'x', ds: { todos: 't' } }).input.pages[0].properties;
  assert.ok(!('date:Due:start' in bare) && !('date:Do on:start' in bare) && !('Person-locked fields' in bare), 'no days, no locks');
  // read back: an open to-do, due and on its day, not counted as fetched
  const row = { url: 'https://www.notion.so/0123456789abcdef0123456789abcdef', createdTime: '2026-12-04T08:40:11.000Z', ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v])) };
  const t = toPage({ todos: [row] }, { person: PERSON }).items[0];
  assert.deepEqual({ title: t.title, state: t.state, dueOn: t.dueOn, day: t.day, origin: t.origin, source: t.source, came: t.fx.came }, { title: 'Send the deck', state: 'todo', dueOn: '2026-12-11', day: '2026-12-07', origin: 'self-started', source: 'manual', came: null });
  const q = keyQuery('t', 'fetch:abc');
  assert.ok(q.test(row) && !q.test({ ...row, 'External key': 'fetch:abd' }));
  assert.match(inputOf(q).data.query, /"External key" = \?/);
});

test('a text property as a fetch gives it (Notion\'s markdown) back to the words, or null when it cannot be read back for sure', () => {
  assert.equal(textOf('Use \\*option\\_two\\* \\<b\\>now\\</b\\> \\\\ \\[see\\] \\`x\\`<br /><br />Thanks,<br>Robin'), 'Use *option_two* <b>now</b> \\ [see] `x`\n\nThanks,\nRobin');
  assert.equal(textOf('Hello '), 'Hello ', 'a space at the end stays');
  assert.equal(textOf('\\- a list mark, escaped'), '- a list mark, escaped', 'any punctuation a backslash escapes');
  assert.equal(textOf(undefined), '', 'an empty property is left out of a fetch');
  assert.equal(textOf('a lone backslash at the end\\'), null);
  assert.equal(textOf('a backslash before a letter \\n'), null);
  assert.equal(textOf('a tag that is not a line break <b>'), null);
});

test('an address or a link whose label is the address itself is its plain words, as Notion writes every one typed (seen on a real record, 16 Dec)', () => {
  assert.equal(textOf('\\{"to":\\["[a.b+c@example.com](mailto:a.b+c@example.com)"\\]\\}'), '{"to":["a.b+c@example.com"]}');
  assert.equal(textOf('See [https://example.com/q4\\_plan](https://example.com/q4_plan), thanks'), 'See https://example.com/q4_plan, thanks');
  for (const md of ['[a@example.com](mailto:b@example.com)', '[https://example.com](https://evil.example)', '[example.com](https://example.com)', '[a@example.com](mailto:a@example.com', '[](https://example.com)', '[**a**](**a**)']) assert.equal(textOf(md), null, md);
});

test('markdown that may be rich text is not read as words: a link, bold, italics, code, strikethrough, an equation', () => {
  assert.equal(textOf('\\[review\\](https://example.com)'), '[review](https://example.com)', 'the literal characters, escaped');
  assert.equal(textOf('\\*\\*bold\\*\\*'), '**bold**');
  for (const md of ['[review](https://example.com)', '**bold**', '*it*', '_it_', 'snake_case', '`code`', '~~gone~~', '$x^2$', '<https://example.com>', '<mention-user url="user://1">Juno</mention-user>', 'a ] alone']) assert.equal(textOf(md), null, md);
  // one ~ or $ alone formats nothing; plain punctuation, a URL, emoji and other scripts are words
  assert.equal(textOf('About ~5 min, $20 at most'), 'About ~5 min, $20 at most');
  const plain = '“Quick one,” it’s Lea\'s call! https://example.com/q4\\_plan?id=7&view=full 🎉👍🏽 日本語 Ελληνικά (ok) #1 @juno > 3<br /><br />Thanks,  <br />Robin  ';
  assert.equal(textOf(plain), '“Quick one,” it’s Lea\'s call! https://example.com/q4_plan?id=7&view=full 🎉👍🏽 日本語 Ελληνικά (ok) #1 @juno > 3\n\nThanks,  \nRobin  ');
});

test('a prepared message keeps its words exactly: spaces and blank lines at either end are not trimmed', () => {
  setNow('2026-12-04T09:40:00');
  const raw = fixtures(now()), t = raw.prepared.find((r) => /^(Reply|Nudge|Email)$/.test(r.Kind));
  t.Text = '\n  Hi,\n\nThanks,\nRobin \n';
  const item = toPage(raw, { person: 'Robin Example', readAt: now().toISOString(), seen: {}, since: null }).items.find((x) => x.start?.prep === pageId(t.url));
  assert.equal(item?.start.text, '\n  Hi,\n\nThanks,\nRobin \n');
});

test('calendar details preserve short events, midnight crossings and safe focus destinations', () => {
  setNow('2026-12-04T09:40:00');
  const raw = windowed(), row = raw.meetings.find(r => r.Title === 'Focus time');
  const read = (end, url) => toPage({ ...raw, meetings: [{ ...row, 'date:Start:start': '2026-12-04T10:00:00', 'date:End:start': end, 'Meeting URL': url }] }, { person: PERSON }).days;
  assert.equal(read('2026-12-04T10:05:00')[0].focus[0].cal.until, '10:05');
  const days = read('2026-12-07T12:00:00', 'https://calendar.google.com/calendar/event?eid=abc');
  assert.equal(days[1].focus[0].s, 0);
  assert.equal(days[1].focus[0].cal.fromDay, days[0].key);
  assert.ok(days[0].focus[0].cal.url);
  assert.equal(read('2026-12-04T11:00:00', 'https://calendar.google.com.evil.example/event')[0].focus[0].cal.url, null);
});

test('a draft being sent: the list reads Ready and Sending, Sending wins for its to-do and is never expired by the clock', () => {
  const q = queries(CFG, '2026-12-04').find((x) => x.key === 'prepared');
  assert.match(q.where, /'Sending'/);
  assert.ok(q.test({ State: 'Sending' }) && q.test({ State: 'Ready' }) && !q.test({ State: 'Used' }));
  const t = raw.todos.find((r) => r.Title === 'Answer Juno about the chart colours'), ready = raw.prepared.find((p) => p['To-do'] === JSON.stringify([t.url]) && p.Kind === 'Reply');
  const sending = { ...ready, url: 'https://www.notion.so/0123456789abcdef0123456789abcd01', Text: 'The one being sent', State: 'Sending', 'date:Made at:start': '2026-11-01T09:00:00.000Z', 'date:Used at:start': '2026-12-04T08:39:00.000Z', 'date:Expires at:start': '2026-12-01T09:00:00.000Z' };
  const P = toPage({ todos: [t], prepared: [ready, sending] }, { person: PERSON }), s = P.items[0].start;
  assert.equal(s.prep, pageId(sending.url)); assert.equal(s.text, 'The one being sent');
  assert.equal(s.sending, true); assert.equal(s.used, '2026-12-04T08:39:00.000Z');
  assert.equal(s.route.conversation, 'CEXAMPLE01', 'its route, for the link to check');
  assert.equal(toPage({ todos: [t], prepared: [ready] }, { person: PERSON }).items[0].start.sending, false);
  // a sheet is never sent: a brief marked Sending is not live work
  assert.equal(toPage({ todos: [t], prepared: [{ ...sending, Kind: 'Brief' }] }, { person: PERSON }).items[0].start.prep, undefined);
});

test('sent from the page: the draft goes from Sending to Used, and one activity line links the message', () => {
  const items = clone(D.items), x = items.find((y) => y.title === 'Answer Juno about the chart colours');
  const before = clone(items);
  edit.remember(x); edit.sentHere(x, { url: 'https://example.slack.com/archives/CEXAMPLE01/p1700000001000200' }, '2026-12-04T08:40:00.000Z');
  const ops = toWrites(before, items, { ...CTX, ds: { ...CTX.ds, prepared: 'pr-ds' } });
  const draft = ops.find((o) => o.input.page_id === before.find((y) => y.id === x.id).start.prep);
  assert.equal(draft.input.properties.State, 'Used'); assert.deepEqual(draft.need, { State: 'Sending' }); assert.equal(draft.copied, undefined, 'no words check: they have gone');
  const lines = ops.filter((o) => o.event);
  assert.equal(lines.length, 1);
  const e = lines[0].input.pages[0].properties;
  assert.deepEqual([e.Kind, e.What, e.Who, e.Where, e.Tool, e['userDefined:URL']], ['Status change', 'Sent your reply to Juno', PERSON, 'Slack', 'Slack', 'https://example.slack.com/archives/CEXAMPLE01/p1700000001000200']);
  const main = props(ops)[0];
  assert.equal(main.Status, 'Waiting'); assert.equal(main['Waiting on'], 'Juno');
  // answered by hand: the same, with no link
  const by = clone(D.items), y = by.find((z) => z.title === 'Answer Juno about the chart colours'), b2 = clone(by);
  edit.sentHere(y, {}); const e2 = toWrites(b2, by, CTX).find((o) => o.event).input.pages[0].properties;
  assert.equal(e2.Kind, 'Status change'); assert.ok(!e2['userDefined:URL']);
});

test('a row as its database\'s own view gives it is the row SQL gives: words back from markdown, and the view that holds every row', () => {
  const row = fromView({ url: 'https://app.notion.com/p/0123456789abcdef0123456789abcdef', Title: 'Ship \\[v2\\] \\*now\\*', Text: '**Question:** this \\_week\\_?<br /><br />- `a` or ~~b~~ *c*<br />snake_case 5 * 3 < 4', Links: 'Meeting note \\| <mention url="https://app.notion.com/p/43925377df2a8115acd1d045ab835167">Website weekly</mention>', 'Person-locked fields': '["Status","Due"]', 'Target URL': 'https://example.com/a_b_c', Urgent: '__YES__', 'date:Due:start': '2026-12-04', 'date:Due:is_datetime': 0, Estimate: 5 });
  assert.equal(row.Title, 'Ship [v2] *now*');
  assert.equal(row.Text, 'Question: this _week_?\n\n- a or b c\nsnake_case 5 * 3 < 4');
  assert.equal(row.Links, 'Meeting note | https://app.notion.com/p/43925377df2a8115acd1d045ab835167');
  assert.equal(fromView({ 'date:Due:start': '2026-12-17T20:33:00.000Z' })['date:Due:start'], '2026-12-17T20:33:00Z', 'a time as SQL gives it');
  // as a real view gave it, 17 Dec 2026: every character that is itself escaped, formatting as tags
  assert.equal(fromView({ Context: 'Signs: A & B \\< C > D, 5 \\* 3, snake\\_case\\_name, \\~10%, \\$5 and \\$6, <code>code</code>, "quoted", \\[x\\], a\\|b; <b>bold</b> and <i>it</i>.' }).Context, 'Signs: A & B < C > D, 5 * 3, snake_case_name, ~10%, $5 and $6, code, "quoted", [x], a|b; bold and it.');
  assert.deepEqual([row['Person-locked fields'], row['Target URL'], row.Urgent, row['date:Due:start'], row.Estimate], ['["Status","Due"]', 'https://example.com/a_b_c', '__YES__', '2026-12-04', 5]);
  const view = (id, v) => `<view url="view://${id}">\n${JSON.stringify(v)}\n</view>`, ds = 'collection://00000000-0000-4000-8000-000000000001';
  const filtered = view('aa', { type: 'table', dataSourceUrl: ds, advancedFilter: { filters: [{ value: { type: 'exact' } }] } }), board = view('bb', { type: 'board', dataSourceUrl: ds }), all = view('cc', { type: 'table', dataSourceUrl: ds, name: 'Default view' });
  assert.equal(viewIn(`<views>\n${filtered}\n${board}\n${all}\n</views>`, ds), 'view://cc');
  assert.equal(viewIn(`<views>\n${filtered}\n${board}\n</views>`, ds), null, 'never one that filters');
  assert.equal(viewIn(all, 'collection://00000000-0000-4000-8000-000000000002'), null);
  assert.equal(databaseIn(`<database url="https://app.notion.com/p/11" data-source-url="${ds}" inline="false">\nTo-dos\n</database>`, ds), 'https://app.notion.com/p/11');
});
