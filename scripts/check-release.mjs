// Run after pnpm check in a clean checkout. Compare with the index so this also works on a staged release.
// Do not print a diff of a built file. It can contain private material if a guard has failed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { released } from './released-pages.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const plugin = 'plugins/fetch';
const setup = plugin + '/skills/setup';
const page = setup + '/assets/fetch-page';
const manifest = JSON.parse(read(plugin + '/.claude-plugin/plugin.json'));
const template = read(setup + '/references/automation-work-template.md');
const changes = read(plugin + '/skills/update/CHANGES.md');
const version = manifest.version.split('.')[0];
assert.match(version, /^[1-9]\d*$/);
assert.equal(template.match(/^  template_version: "(\d+)"/m)?.[1], version, 'Check template_version');
assert.equal(changes.match(/^## Version (\d+)\b/m)?.[1], version, 'Check the newest template change');
console.log('ok   template, plugin and change history agree');

for (const name of ['LICENSE', 'TRADEMARK.md']) {
  assert.ok(read(name).trim() && read(name) === read(plugin + '/' + name), 'Check the plugin copy of ' + name);
}
assert.equal(manifest.license, JSON.parse(read('package.json')).license);
console.log('ok   licence and branding policy travel with the plugin');

const generated = [page, setup + '/references/area-pictures.md', 'app/folders.gen.mjs', 'pup/scene-defs.gen.mjs'];
const git = (...args) => execFileSync('git', [...args, '--', ...generated], { cwd, encoding: 'utf8' });
const stale = git('diff', '--name-only') + git('ls-files', '--others', '--exclude-standard');
if (stale) throw new Error('Generated files differ from the index. Review the build and stage it with its source.\n' + stale);
console.log('ok   generated files match the index');

// An update tells an older page from an edited one by this list, so it has to hold every release before this one.
const listed = new Set(read(setup + '/assets/RELEASED').trim().split('\n'));
const before = released().filter(line => line.split('  ')[2] !== version);
assert.ok(before.every(line => listed.has(line)), 'Run node scripts/released-pages.mjs');
console.log('ok   every released page file is listed');
execFileSync('python3', [setup + '/scripts/check-files.py', page], { cwd, stdio: 'inherit' });
