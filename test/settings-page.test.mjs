// The Settings page's yaml block (app/record/settings-page.mjs): reading it, and the one line a change replaces.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockOf, childOf, entryAt, entryLine, keyAt, keyLine, updateOf, valuesOf, withLine } from '../app/record/settings-page.mjs';

const page = (yaml, extra = '') => `Here is the result of "fetch" for the Page with URL https://www.notion.so/0123456789abcdef0123456789abcdef:
<page url="https://www.notion.so/0123456789abcdef0123456789abcdef">
<properties>
{"title":"Settings"}
</properties>
<content>
Change these on your Fetch page, or here. Fetch reads them at every run.
\`\`\`yaml
${yaml}
\`\`\`${extra}
</content>
</page>`;
const BLOCK = [
  'role: "Product designer, Growth"',
  'hours: "09:00-18:00"',
  'draft_kinds: ["reply","nudge"]',
  'nudge_after: 2',
  'my_own_key: "kept"',
  'instructions: "Write to Juno in Italian.\\nSkip #watercooler, it is \\"fun\\"."',
  'areas:',
  '  - {"name":"Product","sticker":"🧭","covers":"product direction","team":""}',
  '  - {"name":"Hiring","sticker":"👥","covers":"","team":"","was":"People"}',
  'types: []',
].join('\n');

test('a line is read as JSON: quotes, emoji and line breaks in instructions come back exactly', () => {
  const { lines } = blockOf(page(BLOCK)), { values, areas } = valuesOf(lines);
  assert.equal(values.role, 'Product designer, Growth');
  assert.equal(values.nudge_after, 2);
  assert.deepEqual(values.draft_kinds, ['reply', 'nudge']);
  assert.equal(values.instructions, 'Write to Juno in Italian.\nSkip #watercooler, it is "fun".');
  assert.equal(values.my_own_key, 'kept', 'an unknown key is read, and kept');
  assert.deepEqual(areas.map((a) => [a.name, a.sticker, a.was]), [['Product', '🧭', undefined], ['Hiring', '👥', 'People']]);
  assert.equal(areas[0].line, '  - {"name":"Product","sticker":"🧭","covers":"product direction","team":""}');
});
test('a value that is not JSON, or a block with none, reads as nothing (Fetch’s default)', () => {
  assert.equal(valuesOf(blockOf(page('hours: 09:00-18:00')).lines).values.hours, undefined);
  assert.equal(blockOf('<content>\nNo block here.\n</content>'), null);
});
test('a line written is one line of JSON that reads back the same', () => {
  const words = 'Write to Juno in Italian.\nSay "thanks" 🙏, never \\ or \u2028.';
  const line = keyLine('instructions', words);
  assert.ok(!/[\n\r\u2028\u2029]/.test(line), 'one line');
  assert.equal(valuesOf([{ text: line }]).values.instructions, words);
  assert.equal(keyLine('nudge_after', 3), 'nudge_after: 3');
  const e = entryLine({ name: 'Ops "core"', sticker: '⚙️', was: 'Ops' });
  assert.ok(e.startsWith('  - {'));
  assert.equal(valuesOf([{ text: 'areas:' }, { text: e }]).areas[0].name, 'Ops "core"');
});
test('a change replaces only its own line, matched whole', () => {
  const { lines } = blockOf(page(BLOCK)), at = keyAt(lines, 'nudge_after');
  assert.deepEqual(updateOf(lines, at, 'nudge_after: 4'), { old_str: '\nnudge_after: 2\n', new_str: '\nnudge_after: 4\n' });
  const after = withLine(lines, at, 'nudge_after: 4').map((l) => l.text);
  assert.deepEqual(after.filter((_, i) => i !== at), lines.map((l) => l.text).filter((_, i) => i !== at), 'every other line as it was');
  assert.equal(keyAt(lines, 'log_finished'), -1);
  assert.deepEqual(updateOf(lines, -1, 'log_finished: "off"'), { old_str: `\n${lines[0].text}\n`, new_str: `\nlog_finished: "off"\n${lines[0].text}\n` }, 'a missing key goes before the first line');
  assert.equal(keyAt(blockOf(page('role: "a"\nrole: "b"')).lines, 'role'), -2, 'a key written twice is not guessed at');
});
test('an area is found by the line the page knows, else by its name, only under areas', () => {
  const { lines } = blockOf(page(BLOCK));
  const hiring = lines.findIndex((l) => l.text.includes('"Hiring"'));
  assert.equal(entryAt(lines, new Set([lines[hiring].text]), 'Other'), hiring);
  assert.equal(entryAt(lines, new Set(), 'Hiring'), hiring);
  assert.equal(entryAt(lines, new Set(), 'Nobody'), -1);
  assert.equal(entryAt(blockOf(page('types:\n  - {"name":"Hiring"}')).lines, new Set(), 'Hiring'), -1, 'a type of the same name is not an area');
});
test('a block Notion holds in several parts is read as one; a line cut between them is never written', () => {
  const two = `Intro\n\`\`\`yaml\nrole: "Designer"\nhours: "09:00-\n\`\`\`\n\`\`\`yaml\n18:00"\nnudge_after: 3\n\`\`\``;
  const { lines } = blockOf(`<content>\n${two}\n</content>`), { values } = valuesOf(lines);
  assert.equal(values.hours, '09:00-18:00');
  assert.equal(values.nudge_after, 3);
  assert.equal(updateOf(lines, keyAt(lines, 'hours'), 'hours: "08:00-17:00"'), null, 'split: no edit can reach it whole');
  assert.ok(updateOf(lines, keyAt(lines, 'nudge_after'), 'nudge_after: 4'));
  const parts = `\`\`\`yaml\nrole: "Designer"\n\`\`\`\n\n\`\`\`yaml\nnudge_after: 3\n\`\`\``;
  assert.deepEqual(blockOf(parts).lines.map((l) => [l.text, l.split]), [['role: "Designer"', false], ['nudge_after: 3', false]], 'parts that end at a line stay lines');
});
test('the Settings page is the hub’s one child page titled exactly Settings', () => {
  const id = '0123456789abcdef0123456789abcd01', other = '0123456789abcdef0123456789abcd02';
  const hub = (...p) => `<content>\n<database url="https://www.notion.so/0123456789abcdef0123456789abcd09">To-dos</database>\n${p.join('\n')}\n</content>`;
  assert.equal(childOf(hub(`<page url="https://www.notion.so/${id}">Settings</page>`), 'Settings'), id);
  assert.equal(childOf(hub(`<page url="{{https://www.notion.so/Settings-${id}}}">Settings</page>`), 'Settings'), id, 'its link may come wrapped');
  assert.equal(childOf(hub(`<page url="https://www.notion.so/${id}">Settings (old)</page>`), 'Settings'), null);
  assert.equal(childOf(hub(`<page url="https://www.notion.so/${id}">Settings</page>`, `<page url="https://www.notion.so/${other}">Settings</page>`), 'Settings'), null, 'two: neither');
  assert.equal(childOf(hub(), 'Settings'), null);
  // as Notion's fetch gives the hub whole: its own <page> around everything, Settings its first child page
  const HUB = 'https://www.notion.so/0123456789abcdef0123456789abcd00';
  const whole = `Here is the result of "fetch" for the Page with URL ${HUB}:\n<page url="${HUB}">\n<ancestor-path></ancestor-path>\n<properties>\n{"title":"Fetch"}\n</properties>\n<content>\nYour Fetch.\n<page url="https://www.notion.so/${id}">\nSettings\n</page>\n<page url="https://www.notion.so/${other}">\nGuide: Briefs\n</page>\n</content>\n</page>`;
  assert.equal(childOf(whole, 'Settings'), id, 'the first child page is not taken into the hub’s own page');
});
