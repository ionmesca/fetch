// The page on a phone feels like an app, not a website (docs/design.md, The phone): the rules that can be read from
// the styles the page ships. It reads the built template (pnpm build writes it before pnpm test runs) for what the kit
// generates, and app/page.css for what Fetch adds. What only a phone shows (a stuck hover, the home bar, a pull at the
// top) is in docs/OPEN.md.
//   node --test test/touch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const BUILT = read('../plugins/fetch/skills/setup/assets/fetch-page/app.css'), PAGE = read('../app/page.css');
const THEME = JSON.parse(read('../vendor/kit/kit/themes/app.json'));

/** Every style rule as its selector, its declarations and the @-rules around it. */
function rules(css) {
  const out = [], open = [];
  let buf = '';
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') { open.push({ head: buf.trim(), body: '' }); buf = ''; }
    else if (ch === '}') {
      const r = open.pop();
      if (r && !r.head.startsWith('@')) out.push({ sel: r.head, body: (r.body + buf).trim(), at: open.map((o) => o.head).filter((h) => h.startsWith('@')) });
      buf = '';
    } else if (ch === ';') { if (open.length) open.at(-1).body += `${buf};`; buf = ''; }
    else buf += ch;
  }
  return out;
}
const built = rules(BUILT), page = rules(PAGE);
const fine = (r) => r.at.some((a) => /hover:\s*hover/.test(a) && /pointer:\s*fine/.test(a));
const rule = (sel) => page.find((r) => r.sel === sel);

test('a hover answers only a pointer that can hover and is fine, so a tap never leaves one stuck', () => {
  const loose = built.filter((r) => /:hover/.test(r.sel) && !fine(r)).map((r) => r.sel);
  assert.deepEqual(loose, []);
});

test('on a touch screen no field is under 16 px, so focusing one does not zoom the page', () => {
  assert.ok(THEME.text.m.size >= 16, 'the text m step is 16 px or more');
  const coarse = page.filter((r) => r.at.some((a) => /pointer:\s*coarse/.test(a)));
  assert.ok(coarse.some((r) => r.sel === ':root' && /--ls-text-input:var\(--ls-text-m\)/.test(r.body)), 'fields take text m');
  assert.ok(coarse.some((r) => r.sel === ':where(input,textarea,select)' && /font-size:var\(--ls-text-input\)/.test(r.body)), 'every field, the kit\'s or not');
});

test('the page never turns zoom off', () => {
  for (const f of ['../plugins/fetch/skills/setup/assets/fetch-page/index.html', '../vendor/kit/lib/pack.mjs', '../build/page.mjs']) {
    assert.doesNotMatch(read(f), /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(?![.\d]*[1-9])/, f);
  }
});

test('the shell and what sits on its foot follow what is in view (dvh, never vh)', () => {
  assert.doesNotMatch(PAGE.replace(/\/\*[\s\S]*?\*\//g, ''), /\d(\.\d+)?vh\b/);
});

test('no grey flash on a tap, a tap is a tap at once, and a long press does not select a control\'s label', () => {
  assert.match(rule('html').body, /-webkit-tap-highlight-color:transparent/);
  assert.ok(page.some((r) => /^:where\(button,a,[^)]*\[role="tab"\]/.test(r.sel) && /touch-action:manipulation/.test(r.body)));
  const select = page.find((r) => /user-select:none/.test(r.body) && /^:where\(button,/.test(r.sel));
  assert.ok(select && /-webkit-touch-callout:none/.test(select.body));
  for (const r of page) if (/user-select:\s*none/.test(r.body)) assert.doesNotMatch(r.sel, /(^|,)\s*(html|body|:root)\s*(,|$)/, 'never on the page itself');
});

test('the page itself never pulls or bounces; whatever scrolls holds its own pull', () => {
  assert.match(rule('html,body').body, /overscroll-behavior:none/);
  const loose = page.filter((r) => /overflow(-[xy])?:\s*(auto|scroll)/.test(r.body) && !/overscroll-behavior/.test(r.body) && r.sel !== 'html,body').map((r) => r.sel);
  assert.deepEqual(loose, []);
});

test('what sits on a phone\'s foot keeps clear of the home bar', () => {
  const phone = page.filter((r) => r.at.some((a) => a.includes('--phone')));
  for (const sel of ['.tray', 'dialog.planner', '.f-foot:has(>.acts)', '.panel .f-foot', 'ui-toast-region.k-toasts']) {
    const r = phone.find((x) => x.sel === sel);
    assert.ok(r, sel);
    assert.match(r.body, /env\(safe-area-inset-bottom,0px\)/, sel);
  }
});

test('the sheet\'s handle owns the drag; Calendar\'s row of days pans sideways and lets the hours scroll through', () => {
  const phone = page.filter((r) => r.at.some((a) => a.includes('--phone')));
  assert.match(phone.find((r) => r.sel === '.panel .grab').body, /touch-action:none/);
  const days = phone.find((r) => r.sel === '.cal-days').body;
  assert.match(days, /scroll-snap-type:x mandatory/);
  assert.match(days, /touch-action:pan-x pan-y pinch-zoom/);
});
