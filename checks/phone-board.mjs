// A contact sheet of the phone's pictures (shots/phone/), five to a sheet, for looking at them side by side.
//   node checks/phone-board.mjs [--dark]
import { readdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const tag = process.argv.includes('--dark') ? 'dark' : 'light', dir = new URL('../shots/phone/', import.meta.url).pathname;
const files = readdirSync(dir).filter((f) => f.endsWith(`-${tag}.png`) && !f.startsWith('board')).sort();
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1640, height: 760 } });
for (let i = 0; i < files.length; i += 5) {
  writeFileSync(`${dir}board.html`, `<body style="margin:0;display:flex;gap:16px;padding:16px;background:#8892a0;font:13px system-ui">${files.slice(i, i + 5).map((f) => `<figure style="margin:0"><img src="${f}" style="width:308px;display:block;border-radius:10px"><figcaption style="color:#fff;padding-top:6px">${f}</figcaption></figure>`).join('')}</body>`);
  await page.goto(`file://${dir}board.html`); await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}board-${tag}-${i / 5 + 1}.png` });
}
await browser.close(); console.log('boards', Math.ceil(files.length / 5));
