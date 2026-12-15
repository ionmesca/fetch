// FIXTURES. A made-up record in the schema's shape (notion-schema.md), as the connector's SQL mode returns its rows, for
// the stand-in for Notion (host/stand-in.mjs) and the mapping's tests. Every name and word here is invented. It is sized like a
// real working week, so the page's browser checks (checks/look.mjs) meet what a real record holds: a
// full day with more prepared than fits, a week of meetings, two weeks of done work, every state and every awkward row.
import { addDays, at, keyOf, workdayFrom } from '../app/days.mjs';
import { AREA_TEAMS } from './teams.mjs';

const hex = (n, kind) => `${kind.toString(16).padStart(2, '0')}${String(n).padStart(6, '0')}`.padEnd(32, '0');
const url = (n, kind) => `https://www.notion.so/${hex(n, kind)}`;
const J = (a) => JSON.stringify(a);
const date = (name, v, time = true) => (v == null ? {} : { [`date:${name}:start`]: v, [`date:${name}:end`]: null, [`date:${name}:is_datetime`]: time ? 1 : 0 });
const AREAS = { 'Design system': '🧩', Website: '🌐', Dashboard: '📊', Planning: '🧭', 'Help centre': '🛟', Feedback: '💬', Hiring: '👥' };
/** Impact as the setup's default rules set it: documents, decisions and client-facing work high; chat replies and
 * admin low; the rest medium. */
const impactOf = (type) => (/^(Decision|Brand & Web)$/.test(type || '') ? 'High' : /^(Admin|Communication)$/.test(type || '') ? 'Low' : type ? 'Medium' : null);
const PEOPLE = ['Mo Varga', 'Juno Brandt', 'Lea Okafor', 'Sam Ito', 'Noor Haddad', 'Theo Lind'];
/** Where a source's link points, by its tool (a tool with none of its own links like Slack). */
const LINK = { Slack: (k) => `https://example.slack.com/archives/C0/p${k}`, Linear: (k) => `https://linear.app/example/issue/PUP-${k}`, GitHub: (k) => `https://github.com/example/kit/pull/${k}`, Notion: (k) => `https://www.notion.so/example/note-${k}`, Figma: (k) => `https://www.figma.com/design/example-${k}`, Gmail: (k) => `https://mail.google.com/mail/u/0/#inbox/${k}`, Clippings: (k) => `https://clippings.example.com/c/${k}`, 'Personal Sheet': (k) => `https://docs.google.com/spreadsheets/d/example/edit#row=${k}` };

/** The record as it stands at `now` (a Date): rows for each of the six databases. `missed`: this morning's run could
 * not read every Slack channel, and its heartbeat says so. `teams`: the rows carry `Area team` beside `Area`
 * (host/teams.mjs, AREA_TEAMS), as a record does once its automation writes it; without it no row has the property,
 * as in a record made before it. Every fourth row leaves the team empty, as rows do that the automation has not
 * written since the record gained the property: the page reads a team for the area whole. */
export function fixtures(now, { person = 'Robin Example', missed = false, data, teams = false } = {}) {
  const today = keyOf(now);
  /** The working day n working days from today (n < 0: before). */
  const wd = (n) => { let k = today, left = Math.abs(n); const step = n < 0 ? -1 : 1; while (left > 0) { k = addDays(k, step); const w = at(k, 12).getDay(); if (w !== 0 && w !== 6) left--; } return k; };
  const iso = (key, h, m = 0) => at(key, h, m).toISOString();
  const hoursAgo = (h) => new Date(now.getTime() - h * 36e5).toISOString();

  const todos = [], prepared = [], sessions = [], events = [], meetings = [];
  let n = 0, ev = 0, pr = 0, se = 0;
  function todo(title, o = {}) {
    const id = ++n, created = o.created ?? iso(wd(-(id % 9) - 1), 10), wrote = id % 9 === 2 && !o.created ? iso(today, 7, 50) : created; // a few rows this morning's run wrote: what the pup brings as new
    todos.push({
      url: url(id, 1), createdTime: wrote.replace('T', ' ').replace(/\.\d+Z$/, 'Z'), Title: title, Status: o.status || 'Not started', Priority: o.pri || 'Medium', Urgent: o.urgent ? '__YES__' : '__NO__', 'Urgent reason': typeof o.urgent === 'string' ? o.urgent : null,
      ...date('Due', o.due, false), ...date('Do on', o.doOn, false), ...date('Plan start', o.plan?.[0]), ...date('Plan end', o.plan?.[1]), 'Plan set by': o.plan ? 'Person' : null,
      'Calendar block ID': o.block?.id || null, 'Calendar block URL': o.block?.url || null,
      Estimate: o.est ?? 45, Effort: o.effort || 'Light', 'Who can do it': o.who || 'Me', Area: o.area === undefined ? 'Design system' : o.area, 'Area sticker': o.area ? AREAS[o.area] || null : null, ...(teams ? { 'Area team': (id % 4 && o.area && AREA_TEAMS[o.area]) || null } : {}),
      Type: o.type === undefined ? 'Design' : o.type, Project: o.project?.[0] || null, 'Project kind': o.project?.[1] || null, Impact: o.impact !== undefined ? o.impact : impactOf(o.type === undefined ? 'Design' : o.type), Side: o.side || 'Work', Origin: o.origin || 'Asked', Source: o.source || 'Slack', Sources: J([o.source || 'Slack']),
      People: J(o.people || []), 'People IDs': null, 'Waiting on': o.waitingOn || null, ...date('Waiting since', o.waitingOn ? hoursAgo(50) : null),
      ...date('Snooze until', o.snooze), 'State before snooze': o.snooze ? 'Not started' : null, 'Wake reason': o.wake || null,
      'Next step': o.next ?? 'Write the first pass and share it in the channel.', Context: o.ctx ?? 'A short note on why this matters now.', Decided: o.decided || null, 'Still open': o.open || null, Outcome: o.outcome || null,
      Links: o.links || null, 'Related work': o.related || null, 'Part of': J(o.partOf ? [url(o.partOf, 1)] : []), Parts: J((o.parts || []).map((p) => url(p, 1))), Follows: J(o.follows ? [url(o.follows, 1)] : []), 'Followed by': J([]), 'Related to-dos': J([]), Meeting: J(o.meeting ? [o.meeting] : []),
      'Person-locked fields': J(o.locked || []), 'Field reasons': o.reasons || null, ...date('Created at', created), ...date('Done at', o.doneAt), ...date('Last updated', o.doneAt || hoursAgo(3)), 'External key': `slack:C0:${id}`,
    });
    // a trail line: [where, what, hours ago, who, tool]; the tool is Slack for a channel or a DM, else the where
    for (const [i, e] of (o.trail || []).entries()) { const tool = e[4] || (e[0].startsWith('#') || /DM/.test(e[0]) ? 'Slack' : e[0]); events.push({ url: url(++ev, 4), What: e[1], 'Action ID': `run-${id}-${i}`, 'To-do': J([url(id, 1)]), Kind: 'Source activity', Who: e[3] || PEOPLE[i % PEOPLE.length], Where: e[0], Tool: tool, 'userDefined:URL': (LINK[tool] || LINK.Slack)(`${id}${i}`), ...date('When', hoursAgo(e[2])) }); }
    // closed by the automation: it writes a Status change when it does (the person's own closing writes none)
    if (o.closedBy) events.push({ url: url(++ev, 4), What: 'Closed: the pull request merged', 'Action ID': `run-${id}-closed`, 'To-do': J([url(id, 1)]), Kind: 'Status change', Who: 'Automation', Where: 'GitHub', Tool: 'GitHub', 'userDefined:URL': `https://github.com/example/app/pull/${id}`, ...date('When', o.closedBy) });
    if (o.msg) prepared.push({ url: url(++pr, 2), Headline: 'A reply is ready', 'To-do': J([url(id, 1)]), Kind: o.msg.kind || 'Reply', Text: o.msg.text, To: o.msg.to, Where: o.msg.where, 'Target URL': `https://example.slack.com/archives/C0/p${id}`, 'Source version': '1', State: 'Ready', ...date('Made at', hoursAgo(2)), ...date('Expires at', null), ...date('Used at', null) });
    if (o.msg) Object.assign(prepared[prepared.length - 1], { 'Target URL': o.msg.target || prepared[prepared.length - 1]['Target URL'], 'Send to': o.msg.sendTo || null });
    if (o.brief) prepared.push({ url: url(++pr, 2), Headline: 'A brief is ready', 'To-do': J([url(id, 1)]), Kind: o.brief.kind || 'Brief', Text: o.brief.text, To: o.brief.to || 'Claude Code', Where: o.brief.where || 'Claude Code', 'Target URL': o.brief.target || null, 'Source version': '1', State: 'Ready', ...date('Made at', hoursAgo(5)), ...date('Expires at', o.brief.expires), ...date('Used at', null) });
    if (o.session) sessions.push({ url: url(++se, 3), Label: o.session.label, 'To-do': J([url(id, 1)]), Tool: o.session.tool || 'Claude Code', Link: o.session.link || null, State: o.session.state || 'Running', 'Started by': o.session.by || 'Runner', ...date('Updated at', hoursAgo(o.session.ago ?? 1)), Result: o.session.result || null });
    // what the connector's fetch gives for a property where SQL gives something else: a URL Notion turned into a mention
    if (o.md) Object.defineProperty(todos[todos.length - 1], '__md', { value: o.md, enumerable: false, writable: true });
    return id;
  }
  const say = (text, to, where, kind = 'Reply', target) => ({ text, to, where, kind, target });
  const brief = (text, kind = 'Brief', more = {}) => ({ text, kind, ...more });
  // Keep the examples on the first working day when the demo opens at the weekend.
  const firstDay = workdayFrom(today), reviewDay = now >= at(today, 12) ? wd(1) : firstDay;
  const ROADMAP = url(900, 5), roadmapAt = at(firstDay, 16, 45), REVIEW = url(901, 5);
  const LONG = 'We looked at the numbers again this morning and the second option still reads better on small screens, so I would go with it unless legal objects';

  /* On today: more prepared than the day has room for. Messages first, then briefs, reviews, decisions. */
  todo('Answer Juno about the chart colours', { urgent: 'Juno needs sign-off before the release build at noon.', meeting: REVIEW, doOn: today, est: 15, area: 'Dashboard', type: 'Review', people: ['Juno Brandt'], msg: { ...say('Let’s ship option two, Juno. I can follow both lines even where they overlap. Could you check the contrast on the dark theme before we ship?', 'Juno Brandt', '#charts-squad'), sendTo: JSON.stringify({ via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100', outside: false, name: '#charts-squad' }) }, trail: [['#charts-squad', 'Which palette for Monday’s release? The blues look too close in dark mode.', 20, 'Juno Brandt'], ['#charts-squad', 'Added the contrast numbers for both palettes to the doc.', 18, 'Lea Okafor'], ['#charts-squad', 'I tried teal in option two. Ready for sign-off.', 1, 'Mo Varga']], links: 'Chart palettes | https://www.figma.com/design/example-palettes\nColour guidelines | https://www.notion.so/example/colour-guidelines', related: 'ticket | PUP-436 Chart legend | flight | https://linear.app/example/issue/PUP-436' });
  todo('Nudge Sam about the hiring brief', { doOn: today, est: 10, area: 'Hiring', type: 'Admin', people: ['Sam Ito'], msg: say('Hi Sam, a gentle nudge on the hiring brief. Could you send it by Monday?', 'Sam Ito', 'DM Sam', 'Nudge'), trail: [['Slack DM Sam Ito', 'Could you send me the hiring brief by Friday?', 69, person], ['Slack DM Sam Ito', 'I will send the brief soon.', 47, 'Sam Ito']] });
  const LONG_DRAFT = 'Thanks Lea, the shorter headline reads better, so let’s use it. For the first screen I would keep the welcome line and the one button, and move the three feature notes under it so the page fits on a phone without scrolling. The illustration can stay, at half its size. If the agency needs the final words today, send them this version and say the button label may still change after Monday’s review. I will check the translations once the copy is locked and tell you if any line runs long in German.';
  todo('Reply to Lea on the onboarding copy', { est: 15, area: 'Website', type: 'Brand & Web', people: ['Lea Okafor'], msg: say(LONG_DRAFT, 'Lea Okafor', '#site-relaunch'), trail: [['#site-relaunch', 'Here is the onboarding copy for the relaunch. Two headline options in the doc.', 70, 'Lea Okafor'], ['#site-relaunch', 'Option one is closer to the brand voice.', 68, 'Mo Varga'], ['#site-relaunch', 'Option two is shorter, which helps on small screens.', 45, 'Juno Brandt'], ['#site-relaunch', 'The agency asked for the final words by Friday.', 25, 'Lea Okafor'], ['#site-relaunch', 'Can we drop the third feature note?', 23, 'Sam Ito'], ['#site-relaunch', 'Legal is fine with either headline.', 21, 'Noor Haddad'], ['#site-relaunch', 'Translations start as soon as the copy is locked.', 19, 'Theo Lind'], ['#site-relaunch', LONG, 1, 'Mo Varga']] });
  const brf = 'Goal\nFind every control that still uses the 6 px spacing token, and what retiring it would move.\n\nContext\nThe spacing proposal: https://www.notion.so/example/spacing-proposal\nThe new scale, in review: https://github.com/example/kit/pull/82\n\nConstraints\nRead only. Leave tables and generated files alone.\n\nDone when\nEach affected control has a file path, a replacement token and the change in pixels.';
  todo('Audit the spacing tokens', { doOn: today, est: 60, effort: 'Deep', area: 'Design system', type: 'Automation', who: 'Agent', source: 'Linear', brief: brief(brf), trail: [['Linear', 'Can you check which controls would move if we retired the 6 px spacing token?', 24, 'Mo Varga'], ['#kit-crew', 'The new scale is in the proposal. Leave table density alone.', 20, 'Mo Varga']], links: 'Spacing proposal | https://www.notion.so/example/spacing-proposal', related: 'ticket | PUP-428 Retire the 6 px token | todo | https://linear.app/example/issue/PUP-428\npr | #82 New spacing scale | waiting | https://github.com/example/kit/pull/82' });
  todo('Review the toggle switch', { doOn: today, est: 30, area: 'Design system', type: 'Review', brief: brief(brf), people: ['Mo Varga'], trail: [['GitHub', 'Opened a pull request for the toggle switch, with the keyboard fixes and tests.', 5, 'Mo Varga']], due: today, related: 'pr | #91 Toggle switch | flight | https://github.com/example/kit/pull/91' });
  todo('Decide the empty state wording', { doOn: today, est: 20, area: 'Website', type: 'Decision', people: ['Lea Okafor'], decided: 'Keep it short; No illustrations', open: 'Who signs off?', brief: brief('Should the empty state say why the list is empty, or tell people what to do?\n\nOption one: "No projects yet". Short, but may read like an access problem. Lea favours it.\nOption two: "Create your first project". A clear next step, but it repeats the button below. Three testers asked for it.\n\nThe rule we set in October: an empty state names the next step.\n\nRecommendation (guess, from that rule): option two.\n\nDraft reply: Let’s go with "Create your first project", and drop the button label to "New project".', 'Decision', { to: 'Robin Example', where: 'Thread in #site-relaunch', target: 'https://example.slack.com/archives/C0/p66' }), trail: [['#site-relaunch', 'Should the empty state explain why the list is empty or tell people what to do?', 22, 'Lea Okafor'], ['#site-relaunch', 'Three testers read "No projects yet" as an access issue.', 20, 'Lea Okafor']] });
  // its time was put in the calendar from the page (Block this time): the calendar's read gives it back as a focus block
  todo('Prep the roadmap check-in', { doOn: firstDay, est: 30, area: 'Planning', type: 'Meeting prep', meeting: ROADMAP, plan: [iso(firstDay, 15, 30), iso(firstDay, 16)], block: { id: 'ev-block-roadmap-prep', url: 'https://calendar.google.com/calendar/event?eid=example-roadmap-prep' }, brief: brief('About\nPick a launch date for the dashboard. Robin leads; your part is the charts.\n\nRead first\nRelease plan | https://www.notion.so/example/release-plan\nRobin’s message | https://example.slack.com/archives/C01/p123\nChart review | https://www.figma.com/design/example-charts\nhttps://example.com/dashboard/launch-checklist?week=50\n\nWhat to know\n- The charts are ready.\n- The table can ship later, after the keyboard fixes.\n- One more change fits before the holidays.\n\nBring\nShow the charts and propose a date.', 'Prep', { to: 'Robin Example', where: 'Meeting "Roadmap check-in"', expires: iso(firstDay, 17, 15), target: 'https://zoom.us/j/0' }), trail: [['Meeting note "Planning notes"', 'Robin to lead the dashboard review and bring a launch date.', 23, 'Theo Lind', 'Notion'], ['#team-updates', 'We have time for one more change before the holidays.', 18, 'Mo Varga']] });
  todo('Write the release note for the table', { doOn: today, est: 45, area: 'Help centre', type: 'Admin', next: 'Add the density shortcut to the December release note and ask Noor to check it.', trail: [['Linear', 'Could you add a short note explaining how to switch back to roomy rows?', 2, 'Noor Haddad']], links: 'Release notes | ', md: { Links: 'Release notes | <mention-page url="https://www.notion.so/example/release-notes">December release note</mention-page>' } });
  todo('Check the FAQ draft', { doOn: today, est: 20, area: 'Help centre', type: 'Review', trail: [['#faq-crew', 'Draft two of the FAQ is up.', 4]], people: ['Noor Haddad'] });
  todo('Sketch the settings page', { doOn: today, est: 90, effort: 'Deep', area: 'Dashboard', type: 'Design', trail: [['Figma', 'New comments on the settings frame from Tuesday’s review, on the empty states', 30]] });
  todo('Plan the next sprint’s design work', { doOn: today, est: 60, area: 'Planning', type: 'Planning & Team', pri: 'High', decided: 'Two-week sprints; Design review on Thursdays', open: 'Who runs the retro?', trail: [['#team-updates', 'The sprint starts Monday.', 7], ['#team-updates', 'Can we keep Thursday for reviews?', 30], ['Notion', 'Sprint plan updated', 50]], people: ['Theo Lind'] });
  todo('Agree on which columns to keep in the dashboard export when someone hides a column or saves a filtered view', { doOn: wd(1), est: 20, area: 'Dashboard', type: 'Design', trail: [['Linear', 'When I export a saved view, should I get all columns or just the ones I can see?', 2, 'Theo Lind']], related: 'ticket | PUP-451 Export a saved view | flight | https://linear.app/example/issue/PUP-451' });
  todo('Tidy the icon set', { doOn: today, est: 45, area: 'Design system', type: 'Design', next: '', ctx: '' });

  /* Waiting on others */
  todo('Get the legal wording for the banner', { status: 'Waiting', waitingOn: 'Noor (the legal wording)', area: 'Website', type: 'Admin', people: ['Noor Haddad'], trail: [['#site-relaunch', 'Asked Noor for the approved wording for the banner.', 49, person], ['#site-relaunch', 'I’ll check the last line with legal and send the wording by Tuesday.', 44, 'Noor Haddad']] });
  todo('Get the help screenshots from Theo', { status: 'Waiting', waitingOn: 'Theo', area: 'Help centre', type: 'Admin', people: ['Theo Lind'], trail: [['DM Theo', 'On it this week.', 30]] });
  todo('Confirm the survey dates', { status: 'Waiting', waitingOn: 'Juno', area: 'Feedback', type: 'Planning & Team', people: ['Juno Brandt'], trail: [['#user-voices', 'I’ll have the survey dates next week.', 70]] });
  todo('Translations for the footer', { status: 'Waiting', waitingOn: 'Sam', area: 'Website', type: 'Admin', people: ['Sam Ito'], trail: [['#site-relaunch', 'Sent the footer to the agency for translation.', 120]] });

  /* Maybe mine */
  todo('Look into the slow dashboard filter', { status: 'Maybe', area: 'Dashboard', type: 'Review', next: 'Someone asked in #user-voices whether design can help', trail: [['#user-voices', 'Is this a design issue?', 9]] });
  todo('A logo for the internal tool', { status: 'Maybe', area: 'Other', type: 'Design', trail: [['#watercooler', 'Anyone fancy making a logo?', 40]] });
  todo('Review the feedback form fields', { status: 'Maybe', area: 'Feedback', type: 'Review', trail: [['#user-voices', 'Can someone review the form?', 28]] });

  /* In flight: an agent's run, one started by the person */
  todo('Generate the token documentation', { status: 'In flight', area: 'Design system', type: 'Automation', session: { label: 'Write token docs', state: 'Running', link: 'https://claude.ai/code/session_example' }, trail: [['Claude', 'Session started', 2]] });
  todo('Compare the newsletter tools', { status: 'In flight', area: 'Website', type: 'Automation', session: { label: 'Newsletter tool comparison', state: 'Started', by: 'Person' }, trail: [['#team-updates', 'Our newsletter tool keeps timing out. Worth trying two or three others?', 48]] });
  todo('Migrate the old banners', { status: 'In flight', area: 'Website', type: 'Design', session: { label: 'Move the banners to the new layout', state: 'Finished', ago: 2, result: 'Moved 14 of 16 banners. Two use an old image size and need a decision.', link: 'https://claude.ai/code/session_banners' }, trail: [['Linear', 'Can an agent move the old banners to the new layout?', 24, 'Lea Okafor']] });

  /* Snoozed */
  todo('Revisit the colour audit', { snooze: iso(wd(3), 9), area: 'Design system', type: 'Review', next: 'Check the legend against the new palette in both themes.', trail: [['Clippings', 'Can you review the contrast issues once the new palette is live?', 22, 'Rae Pell']] });
  todo('Book the user interviews', { snooze: iso(wd(1), 14), area: 'Feedback', type: 'Admin' });

  /* The rest, not started, no day: old ones, late ones, a parent with parts, related work, links, no area, personal */
  const parent = todo('Ship the new table', { area: 'Design system', type: 'Design', pri: 'High', created: iso(wd(-12), 9), due: wd(-2), related: 'ticket | PUP-388 | flight | https://linear.app/example/issue/PUP-388\npr | Table density | waiting | https://github.com/example/kit/pull/12', links: 'Spec | https://www.notion.so/example/spec\nDesign | https://www.figma.com/design/example\nnot a link', trail: [['#kit-crew', 'The density toggle is in.', 6], ['GitHub', 'Review requested', 5]], people: ['Mo Varga', 'Juno Brandt', 'Lea Okafor', 'Sam Ito'] });
  todo('Table: dense rows', { status: 'Done', partOf: parent, area: 'Design system', doneAt: iso(wd(-1), 15) });
  todo('Table: sticky header', { partOf: parent, area: 'Design system' });
  todos.find((t) => t.url === url(parent, 1)).Parts = J([url(n - 1, 1), url(n, 1)]);
  todo('Write the accessibility checklist', { area: 'Design system', type: 'Admin', created: iso(wd(-11), 11), est: null, trail: [['Notion', 'Checklist draft started', 200]] });
  todo('Update the brand guidelines', { area: 'Website', type: 'Brand & Web', created: iso(wd(-10), 11), due: wd(-3) });
  todo('Clean up the Figma library', { area: null, type: null, created: iso(wd(-9), 11), est: 20, next: 'Give the agent edit access to the library file, then start it again.', session: { label: 'Find unused components', tool: 'Claude', state: 'Failed', ago: 23, result: 'Stopped: the library file needs edit access.', link: 'https://claude.ai/chat/example' } });
  todo('Book the table for the birthday dinner', { area: 'Other', type: 'Admin', side: 'Personal', source: 'Personal Sheet', est: 5, msg: { ...say('Hi,\n\nCould we move our table for six on Saturday from 19:00 to 19:30? Everything else stays the same.\n\nThanks,\nRobin', 'Venue', 'Personal Gmail', 'Email', 'https://mail.google.com/mail/u/0/#inbox/venue'), sendTo: JSON.stringify({ via: 'gmail', mode: 'new', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) }, trail: [['Personal Sheet', 'Email the venue: move the dinner to 19:30.', 22, person, 'Personal Sheet'], ['Gmail', 'We can hold the table for six. Let us know the time.', 18, 'The venue', 'Gmail']] });
  todo('Draft the quarterly design update', { area: 'Planning', type: 'Planning & Team', due: wd(4), est: 60, trail: [['#team-updates', 'The quarterly update is due Thursday.', 30]] });
  todo('Fix the dark mode chart legend', { area: 'Dashboard', type: 'Design', est: 15, wake: 'The reporter added a screenshot', trail: [['Linear', 'PUP-433 reported', 10]] });
  todo('Review the hiring task', { area: 'Hiring', type: 'Review', est: 30, follows: 1 });

  /* Closed in the last two weeks: three or so each working day, more on one */
  const OUTCOMES = ['Shipped a higher-contrast focus ring for every button in the library.', 'Reduced the delay from 800 to 300 ms. Moving between controls now shows the next tooltip at once.', 'Shipped to everyone'];
  const DONE = ['Ship the button states', 'Review the date picker', 'Answer the newsletter question', 'Fix the tooltip delay', 'Write the changelog', 'Update the help article', 'Decide the chip sizes', 'Prep the retro', 'Tidy the colour tokens', 'Reply about the logo'];
  const areas = Object.keys(AREAS), types = ['Design', 'Review', 'Decision', 'Admin', 'Meeting prep', 'Automation', 'Brand & Web'];
  // the efforts an area's work moves forward, with their kind; every third to-do belongs to none
  const PROJECTS = { 'Design system': [['Table component', 'Epic'], ['Calmer tokens', 'Goal']], Website: [['Site relaunch', 'Epic']], Dashboard: [['Chart colours', 'Epic'], ['Faster dashboard', 'Goal']], Planning: [['Q1 roadmap', 'Roadmap item']], 'Help centre': [['December release notes', 'Project']], Feedback: [['Customer survey', 'Project']], Hiring: [['Design hire', 'Goal']] };
  const projectFor = (area, n) => { const l = PROJECTS[area] || []; return n % 3 === 2 ? null : l[n % l.length] || null; };
  // What a finished to-do moved, as the automation leaves it in Field reasons (app/progress.mjs, movedOf): two whole
  // lines on high-impact to-dos, the later of which Track progress opens on, and one line with parts missing, which
  // is no evidence. `worst` and `many` carry none, so the page's other opening is seen too.
  const WITH = PEOPLE.filter((p) => !p.startsWith('Juno'));
  const MOVED = {
    '1-0': (day, who) => `Impact: High, a decision others acted on.\nMoved: ${who.split(' ')[0]} closed 4 support tickets after your fix. | ${who} | ${day} | "The tooltips answer at once now. I’ve closed the four tickets about the delay." | https://example.slack.com/archives/C0/p4104`,
    '3-0': (day, who) => `Moved: ${who.split(' ')[0]} updated 3 sites after your reply. | ${who} | ${day} | "Your reply settled which logo to use. I’ve shipped it on all 3 sites." | https://example.slack.com/archives/C0/p4102`,
    '2-2': () => 'Moved: The palette was picked | Juno Brandt | soon | no words | example.com',
  };
  // Stand-in only, ?data=lot: a heavy fortnight. Up to fourteen done a day, most of it in one area with six projects
  // (one with a long name), and tickets, pull requests, documents and design files on most to-dos.
  const lot = data === 'lot';
  if (lot) PROJECTS['Design system'] = [['Table component', 'Epic'], ['Calmer tokens', 'Goal'], ['Move every table in the dashboard to the new component and retire the old one', 'Epic'], ['Dark theme', 'Roadmap item'], ['Icon refresh', 'Project'], ['Accessible forms', 'Goal']];
  const VERBS = ['Ship', 'Review', 'Fix', 'Write up', 'Decide', 'Tidy', 'Test', 'Document', 'Rework', 'Check', 'Draft', 'Close out'];
  const NOUNS = ['the button states', 'the date picker', 'the tooltip delay', 'the chip sizes', 'the colour tokens', 'the table header', 'the empty states', 'the focus ring', 'the form errors', 'the icon grid', 'the dark surfaces', 'the menu spacing', 'the loading rows'];
  const lotTitle = (n) => `${VERBS[n % VERBS.length]} ${NOUNS[(n * 5 + Math.floor(n / VERBS.length)) % NOUNS.length]}`;
  const lotRelated = (n) => [n % 2 ? `pr | #${200 + n} ${lotTitle(n).replace(/^\S+ the /, '')} | done | https://github.com/example/kit/pull/${200 + n}` : '', n % 3 === 0 ? `ticket | PUP-${500 + n} ${lotTitle(n)} | done | https://linear.app/example/issue/PUP-${500 + n}` : ''].filter(Boolean).join('\n') || null;
  const lotLinks = (n) => [n % 4 === 1 ? `Notes on ${lotTitle(n).replace(/^\S+ /, '')} | https://www.notion.so/example/notes-${n}` : '', n % 7 === 2 ? `Frames for ${lotTitle(n).replace(/^\S+ /, '')} | https://www.figma.com/design/example-${n}` : '', n % 19 === 3 ? `Walkthrough | https://www.loom.com/share/example-${n}` : ''].filter(Boolean).join('\n') || null;
  let lotN = 0;
  for (let back = 0; back < 10; back++) {
    const k = wd(-back), many = lot ? [9, 14, 6, 11, 4, 12, 7, 8, 5, 10][back] : back === 2 ? 5 : back === 0 ? 2 : 3;
    for (let i = 0; i < many; i++) {
      const created = back > 6 && i === 0 ? iso(wd(-back - 9), 9) : i === 1 ? iso(k, 8) : iso(wd(-back - 2), 9);
      // who each was with: one or two people on most, nobody on every third (Juno is on open work only: the search
      // checks count the matches for her name)
      const people = i % 3 === 2 ? [] : [WITH[(back * 2 + i) % WITH.length], ...(i === 0 && back % 2 ? [WITH[(back + 3) % WITH.length]] : [])];
      if (lot) { const n = lotN++, area = i % 3 ? 'Design system' : areas[(back + i) % areas.length]; todo(lotTitle(n), { status: 'Done', doneAt: iso(k, 9 + (i % 9)), created, people, area, project: n % 4 === 3 ? null : (PROJECTS[area] || [])[(n * 5 + 2) % (PROJECTS[area] || [1]).length] || null, type: types[(back * 2 + i) % types.length], outcome: i % 2 ? OUTCOMES[(back + i) % OUTCOMES.length] : null, origin: i % 3 ? 'Asked' : 'Self-started', source: ['Slack', 'Notion', 'Linear', 'GitHub', 'Calendar'][(back + i) % 5], related: lotRelated(n), links: lotLinks(n), reasons: MOVED[`${back}-${i}`]?.(k, people[0] || WITH[0]) }); continue; }
      todo(DONE[(back * 3 + i) % DONE.length], { status: 'Done', doneAt: iso(k, back === 0 ? 8 : 11 + i), created, people, reasons: MOVED[`${back}-${i}`]?.(k, people[0]), closedBy: back === 0 ? iso(k, 7, 55) : null, area: areas[(back + i) % areas.length], project: projectFor(areas[(back + i) % areas.length], back + i * 2), type: types[(back * 2 + i) % types.length], outcome: i % 2 ? OUTCOMES[(back + i) % OUTCOMES.length] : back === 0 && i === 0 ? OUTCOMES[0] : null, trail: back === 0 && i === 0 ? [['GitHub', 'Merged the fix and published the library.', 4, 'Mo Varga']] : undefined, origin: i % 3 ? 'Asked' : 'Self-started', source: ['Slack', 'Notion', 'Linear', 'GitHub', 'Calendar'][(back + i) % 5], related: i === 0 && back < 6 ? [`pr | A made-up pull request | done | https://github.com/example/app/pull/${40 + back}`, ...(back === 1 ? ['pr | Its follow-up | done | https://github.com/example/plugins/pull/7'] : []), ...(back === 2 ? ['pr | Still in review | flight | https://github.com/example/app/pull/99'] : [])].join('\n') : null });
    }
  }
  // one fuller project, so an opened project has something to add up: pull requests, documents, a design file, a video
  const TABLE = [
    ['Design the table’s empty state', 'Design', 'High', 'Agreed in the design review and handed to the build.', null, 'Empty state | https://www.figma.com/design/example-empty-state'],
    ['Build the sortable header', 'Automation', 'Medium', 'Merged. Sorting works on every column.', 'pr | #104 Sortable header | done | https://github.com/example/kit/pull/104\npr | #107 Sort arrows | done | https://github.com/example/kit/pull/107', null],
    ['Review the table’s keyboard path', 'Review', 'Medium', null, 'pr | #109 Keyboard path | done | https://github.com/example/kit/pull/109', null],
    ['Write the table’s usage notes', 'Admin', 'Low', 'Published in the library’s docs.', null, 'Usage notes | https://www.notion.so/example/table-usage\nWalkthrough | https://www.loom.com/share/example-table'],
    ['Decide the row heights', 'Decision', 'High', 'Three heights, compact by default.', null, 'Decision note | https://www.notion.so/example/row-heights'],
  ];
  for (const [i, [title, type, impact, outcome, related, links]] of TABLE.entries())
    todo(title, { status: 'Done', doneAt: iso(wd(-(i + 1)), 14), created: iso(wd(-(i + 4)), 9), area: 'Design system', project: ['Table component', 'Epic'], type, impact, outcome, related, links, origin: i % 2 ? 'Asked' : 'Self-started', source: ['Slack', 'GitHub', 'GitHub', 'Notion', 'Slack'][i], people: [WITH[i % WITH.length]], reasons: i === 4 ? `Impact: High, a decision others built on.\nMoved: ${WITH[4 % WITH.length].split(' ')[0]} built all three row heights after your call. | ${WITH[4 % WITH.length]} | ${wd(-5)} | "Went with your three heights, compact by default. It’s in." | https://example.slack.com/archives/C0/p4110` : undefined });
  todo('One from four weeks back', { status: 'Done', doneAt: iso(wd(-18), 10), created: iso(wd(-19), 9), area: 'Other', impact: null }); // from before the record had Impact
  todo('An old one, closed long ago', { status: 'Done', doneAt: iso(wd(-30), 10), area: 'Other' });
  todo('Not mine after all', { status: 'Not mine', doneAt: iso(wd(-1), 10), area: 'Other', outcome: 'Lea took the logo work.' });

  /* Meetings: a week of them, read up to six working days ahead (the page says the rest is not read yet) */
  const DAY = [[10, 0, 30, 'Stand-up'], [11, 0, 60, 'Design review'], [13, 0, 30, '1:1 Mo / Robin'], [14, 30, 60, 'Sprint planning'], [16, 0, 45, 'Customer call']];
  // back to the read's first day, so Track progress can tell a focused day from a scattered one: every third day
  // before this week holds only the stand-up
  for (let i = -9; i <= 6; i++) {
    const k = wd(i);
    for (const [j, [h, m, len, title]] of DAY.entries()) {
      if ((i + j) % 4 === 3 && !(k === firstDay && j === 2)) continue;
      if (i < -3 && i % 3 === 0 && j) continue;
      const s = at(k, h, m);
      // A prep without a deliverable lives on its occurrence (the design review's has a to-do linked to the meeting, and
      // no draft). The roadmap below uses its linked draft instead, in every shape a prep's text takes.
      const prep = k === reviewDay && j === 1 ? 'About\nChoose a chart palette for the dashboard.\n\nRead first\nChart palettes | https://www.figma.com/design/example-palettes\n\nWhat to know\nLea added contrast scores. Juno’s teal line is easier to follow where the lines cross.'
        : k === firstDay && j === 2 ? 'Mo is waiting for your review of the keyboard fixes in the toggle switch.'
        : i === 1 && j === 3 ? 'Theo moved the design review to Thursday. The team still needs someone to run the retro.'
        : k === firstDay && j === 4 ? 'About\nFind out why the team exports the dashboard each Friday.\n\nRead first\nExport request | https://example.com/export-request\n\nWhat to know\nNoor said the finance team needs totals by region. Today’s export combines all regions.'
        : null;
      const guests = j === 2 ? ['Mo Varga'] : j === 1 ? ['Juno Brandt', 'Lea Okafor'] : j === 3 ? ['Theo Lind', 'Mo Varga', 'Sam Ito'] : PEOPLE.slice(j, j + 2);
      meetings.push({ url: k === reviewDay && j === 1 ? REVIEW : url(meetings.length + 1, 5), Title: title, 'Event ID': `ev-${i}-${j}`, ...date('Start', s.toISOString()), ...date('End', new Date(s.getTime() + len * 6e4).toISOString()), 'All day': '__NO__', Kind: 'Meeting', Attendees: J(guests), Prep: prep, Organizer: j === 1 ? 'juno@example.com' : j === 4 ? 'noor@company.com' : 'mo@example.com', RSVP: j === 4 && i === 1 && k !== firstDay ? 'Declined' : 'Accepted', Recurring: j === 1 || j === 4 ? '__NO__' : '__YES__', 'Meeting URL': 'https://zoom.us/j/0', 'Notes URL': null, 'To-dos': J(k === reviewDay && j === 1 ? [url(1, 1)] : []) });
    }
    // the person's own focus time every other morning (Kind = Focus): drawn apart, never counted as a meeting
    if (i % 2 === 0) { const s = at(k, 8, 30); meetings.push({ url: url(meetings.length + 1, 5), Title: 'Focus time', 'Event ID': `ev-${i}-focus`, ...date('Start', s.toISOString()), ...date('End', new Date(s.getTime() + 90 * 6e4).toISOString()), 'All day': '__NO__', Kind: 'Focus', Attendees: J([]), Organizer: null, RSVP: 'Accepted', Recurring: '__YES__', 'Meeting URL': null, 'Notes URL': null, 'To-dos': J([]) }); }
  }
  meetings.push({ url: url(meetings.length + 1, 5), Title: 'Prep the roadmap check-in', 'Event ID': 'ev-block-roadmap-prep', ...date('Start', iso(firstDay, 15, 30)), ...date('End', iso(firstDay, 16)), 'All day': '__NO__', Kind: 'Focus', Attendees: J([]), Organizer: null, RSVP: 'Accepted', Recurring: '__NO__', 'Meeting URL': null, 'Notes URL': null, 'To-dos': J([]) });
  meetings.push({ url: ROADMAP, Title: 'Roadmap check-in', 'Event ID': 'ev-roadmap', ...date('Start', roadmapAt.toISOString()), ...date('End', new Date(roadmapAt.getTime() + 30 * 6e4).toISOString()), 'All day': '__NO__', Kind: 'Meeting', Attendees: J(['Theo Lind', 'Mo Varga']), Organizer: 'theo@example.com', RSVP: 'Accepted', Recurring: '__NO__', 'Meeting URL': 'https://zoom.us/j/0', 'Notes URL': null, 'To-dos': J([url(7, 1)]) });
  meetings.push({ url: url(meetings.length + 1, 5), Title: 'Company offsite', 'Event ID': 'ev-offsite', ...date('Start', wd(2), false), ...date('End', wd(3), false), 'All day': '__YES__', Attendees: J([]), Organizer: null, RSVP: 'Accepted', Recurring: '__NO__', 'Meeting URL': null, 'Notes URL': null, 'To-dos': J([]) });

  /* The automation's runs: last evening's and this morning's, each a heartbeat row with its counts and what it read */
  const beat = (when, what) => events.push({ url: url(++ev, 4), What: what, 'Action ID': `run-${when.slice(0, 16)}-heartbeat`, 'To-do': J([]), Kind: 'Automation run', Who: 'Automation', Where: null, Tool: 'Notion', 'userDefined:URL': null, ...date('When', when) });
  beat(iso(wd(-1), 17, 55), '+1 new, 4 updated, 0 wakes, 0 replies, 1 closed, 1 drafts, 0 source errors · read: slack 15/15 channels + dms + mentions + own; calendar 118 events (20 Nov–1 Jan); linear 6/6 tickets; notes 2; waiting threads 4/4');
  beat(iso(today, 7, 55), missed ? '+3 new, 5 updated, 0 wakes, 1 replies, 2 closed, 3 drafts, 1 source errors · read: slack 9/15 channels + dms + mentions + own; calendar 118 events (20 Nov–1 Jan); linear 6/6 tickets; notes 3; waiting threads 4/4; errors: slack 6 channels (channel_not_found)' : '+3 new, 5 updated, 0 wakes, 1 replies, 2 closed, 3 drafts, 0 source errors · read: slack 15/15 channels + dms + mentions + own; calendar 118 events (20 Nov–1 Jan); linear 6/6 tickets; notes 3; waiting threads 4/4');

  const rollup = Array.from({ length: 30 }, (_, i) => { const k = addDays(today, -15 - i); return { url: url(i + 1, 6), Day: k, ...date('Date', k, false), 'Done count': i % 4, 'Came in count': (i + 1) % 3, 'Open end of day': 30 + (i % 5), 'Meeting minutes': 120 + i, 'By area': '{}', 'By type': '{}', 'By source': '{}', 'By origin': '{}', Finalized: '__YES__' }; });
  // Stand-in only. Choose a record with ?data=empty, one, first, worst or many.
  if (data === 'empty') return { todos: [], prepared: [], sessions: [], events: [], meetings: [], rollup: [] };
  if (data === 'one' || data === 'first') {
    const open = todos.filter((r) => r.Status === 'Not started' && !r['date:Snooze until:start']);
    if (data === 'one') return { todos: open.slice(0, 1), prepared: prepared.slice(0, 1), sessions: [], events: events.slice(-1), meetings: [], rollup: [] };
    const batch = Array.from({ length: 33 }, (_, i) => ({
      ...open[i % open.length], url: url(i + 1, 1), Title: `Review field note ${i + 1}`, 'External key': `note:${i}`,
      Parts: '[]', 'Part of': '[]', createdTime: iso(today, 7, 45), ...date('Created at', iso(today, 7, 45)),
    }));
    return { todos: batch, prepared: [], sessions: [], events: events.slice(-1), meetings, rollup: [] };
  }
  if (data === 'worst' || data === 'many') {
    const mail = 'bartholomew.fitzgerald+platform-notifications@example.com';
    const area = 'InternationalisationAndAccessibilityReviewForEnterpriseOnboarding';
    const path = 'https://example.com/projects/onboarding/review/ReleaseCandidateWithRegionalAccessibilityAndProcurementRequirements';
    Object.assign(todos[0], { Title: path, Area: area, People: J([mail, 'Jo', 'J', 'Đặng', '王秀英', 'نور', '👩🏽‍💻', 'Ólafur', 'Wiśniewska-Kowalczyk']),
      Links: Array.from({ length: 12 }, (_, i) => `${area} v${i + 1} | ${path}/${i}`).join('\n') });
    Object.assign(events[0], { Who: mail, Where: path, What: path });
    Object.assign(prepared[0], { To: mail, Where: path, Text: Array.from({ length: 40 }, (_, i) => `Check ${i + 1} · ${path}`).join('\n') });
    for (const r of todos) r['Field reasons'] = null; // no evidence: Track progress opens on the count and the folders
    Object.assign(todos[1], { Title: '好', Area: null, Type: null, Estimate: null });
    todos[2].Title = '👩🏽‍💻 Đặng · مراجعة الألوان <b>R&D</b> & 日本語';
    todos[3].Title = '';
    todos.find((r) => r.Status === 'Waiting')['Waiting on'] = mail;
    todo('Compare all regional sign-off dates before sharing the final proposal for the next round of accessibility checks with the internationalisation and operations teams', { area, type: area, people: [mail], trail: [['Notion', path, 0, mail]] });
    for (let i = 0; i < 4; i++) meetings.push({ ...meetings[0], url: url(800 + i, 5), 'Event ID': `extra-${i}`, Title: path,
      ...date('Start', iso(today, 10)), ...date('End', iso(today, 10, i ? 30 : 5)) });
    if (data === 'many') for (let i = 1; i <= 1284; i++) todo(`Review translation ${i}`, { area, created: hoursAgo(1), doOn: today });
  }
  return { todos, prepared, sessions, events, meetings, rollup };
}

/** The made-up owner's hub page: its markdown as the connector's fetch gives a page's content, with its Settings block
 * (automation-work-template.md's, filled with invented values), and where the page sits. `hubOf(config)` takes the
 * page's config: the block names the same data sources. */
export const HUB_URL = url(1, 9);
export function hubOf({ person = 'Robin Example', notion = {} } = {}) {
  const ds = (k) => notion[`${k}DsId`] || `collection://00000000-0000-4000-8000-00000000000${['todos', 'prepared', 'sessions', 'events', 'meetings', 'rollup'].indexOf(k) + 1}`;
  const md = `Private workspace for your Fetch automation and page. Keep this page private — never move it to a shared teamspace.
<database url="{{${url(2, 9)}}}" inline="true">To-dos</database>
## Settings
\`\`\`yaml
person:
  name: "${person}"                 # e.g. Maya Chen
  role: "Product designer, Design system"   # tells you which asks are theirs to do
  email: "robin@example.com"
  slack_handle: "@robin"                # Optional
  timezone: "Europe/Berlin"             # e.g. Europe/Zurich
  working_hours: "09:00-18:00"          # Monday to Friday

notion:
  hub_page_url: "${HUB_URL}"
  todos_ds_id: "${ds('todos')}"
  prepared_ds_id: "${ds('prepared')}"
  sessions_ds_id: "${ds('sessions')}"
  events_ds_id: "${ds('events')}"
  meetings_ds_id: "${ds('meetings')}"
  rollup_ds_id: "${ds('rollup')}"

sources:
  slack:
    enabled: true                       # Optional; set true when Slack is connected
    user_id: "U0123ABCD"                # e.g. U0123ABCD; search mentions by the user ID
    channels:                           # Channels to watch, each as "#name (channel ID)"
      - "#kit-crew (C0123ABCD)"
      - "#site-relaunch (C0456EFGH)"
      - "#charts-squad (C0789IJKL)"
    review_channels: []                 # Optional, same form
    maybe_channels: ["#faq-crew (C0000MNOP)"]
    watch_dms_and_mentions: true
    name_keywords: ["Robin"]
    user_groups: []
    key_people: ["Mo Varga", "Juno Brandt"]   # Kept by Fetch
  transcripts:
    enabled: false                      # Optional
    kind: "notion_ai_meeting_notes"     # notion_ai_meeting_notes | notion_database | google_drive | none
    location_url: ""
  calendar:
    enabled: true                       # Optional; set true when Google Calendar is connected
    calendar_id: "robin@example.com"
  linear:
    enabled: true
    team_keys: ["PUP"]                  # e.g. ["PROD", "ENG"]
    assignee: "Robin Example"
  github:
    enabled: false
    username: "robin-example"
    repos: ["example/kit"]
  work_gmail:
    enabled: false                      # Leave false unless real action items arrive by email
  personal_sheet:
    enabled: false
    sheet_url: ""
    tasks_tab: "Personal Tasks"
    meetings_tab: ""
  ashby:
    enabled: true                       # Robin's own pending Ashby tasks
  hibob:
    enabled: true
    tasks: true                         # Robin's own open HiBob tasks
    leadership: true                    # Leadership names and titles, used only as key people
    leadership_titles: ["CEO", "CTO", "VP of"]
  other:
    - name: "Figma"
      kind: "notes"
      scope: "comments on files Robin owns or is mentioned in, the replies in those threads, and review requests on the kit's library pages, newest first"
      read: "Read comments since \`since\`."
    - name: "Hiring board"
      enabled: true                     # Written by set-up; false switches it off
      kind: "tickets"
      scope: "Robin's own pending hiring tasks: scorecards and interview feedback due, and candidates waiting on Robin's decision"
      read: "Read the pending tasks assigned to Robin and every candidate on the ticket list in full."

areas:                                  # What the work is for
${Object.entries(AREAS).map(([name, sticker]) => `  - { name: "${name}", sticker: "${sticker}", covers: "work on ${name.toLowerCase()}" }`).join('\n')}
  - { name: "Other", sticker: "📁", covers: "one-offs that fit nowhere else" }

types:                                  # Activities
  - { name: "Design", covers: "drawing screens, flows and components" }
  - { name: "Review", covers: "feedback, edits or sign-off on someone else's work" }
  - { name: "Decision", covers: "a call or trade-off to make or get made" }
  - { name: "Admin", covers: "access, forms, bookings and routine housekeeping" }
  - "Automation"

projects:                               # Optional: named projects with an end
  - { name: "Table component", kind: "Epic", covers: "the new data table, sorting and filtering; Linear project Table" }

options:
  first_run_lookback_hours: 48
  prepare_drafts: true                  # Set false only if a separate drafts automation handles Prepared
  draft_tone: "short, direct, friendly" # Optional: tone guidance for Prepared drafts
  nudge_after_working_days: 2
  log_own_work: true                    # Records what the person finished unasked as Done to-dos
  prep_lookahead_working_days: 2        # Working days ahead (in working_hours) a meeting gets prep
  open_todo_target: 0                   # Above 0: the run report names the open to-dos beyond this many
  team_pulse_people: []                 # Optional
  own_rules:                            # Optional: standing rules added on top of the rules below
    - "Asks in #faq-crew start as Maybe unless they name Robin."

setup:                                  # Read by /fetch:setup and /fetch:update; the run itself ignores this group
  task_name: "Fetch — Work Sync"
  task_id: "trig_EXAMPLE"
  schedule: "Weekdays at 07:38 and 17:38, Europe/Berlin"
  page_url: "https://claude.ai/code/artifact/example"
  model: "Claude Opus 5.5"
  template_version: "8"
  skipped: []
\`\`\`
`;
  return { url: HUB_URL, md };
}
