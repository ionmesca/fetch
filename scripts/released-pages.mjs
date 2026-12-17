// Lists every page file Fetch has released, so an update can tell an older page from an edited one.
// Reads the history of main (what people could install, not side branches) and writes the list beside the plugin's page files:
//   node scripts/released-pages.mjs [<ref>]     (origin/main when no ref is given)
// Run it when a release is cut. check-release.mjs stops a release whose list misses the one before it.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const setup = 'plugins/fetch/skills/setup/assets';
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 26 });

/** Every released file's hash, each with the newest version that shipped it. */
export function released(ref = 'origin/main') {
  const newest = new Map();
  for (const commit of git('log', ref, '--first-parent', '--format=%h', '--', setup + '/fetch-page/SHA256SUMS').split('\n').filter(Boolean)) {
    const version = Number(JSON.parse(git('show', commit + ':plugins/fetch/.claude-plugin/plugin.json')).version.split('.')[0]);
    for (const line of git('show', commit + ':' + setup + '/fetch-page/SHA256SUMS').split('\n').filter(Boolean)) {
      newest.set(line, Math.max(version, newest.get(line) ?? 0));
    }
  }
  return [...newest].map(([line, version]) => line + '  ' + version)
    .sort((a, b) => b.split('  ')[2] - a.split('  ')[2] || (a.slice(66) + a < b.slice(66) + b ? -1 : 1));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lines = released(process.argv[2]);
  writeFileSync(cwd + setup + '/RELEASED', lines.join('\n') + '\n');
  console.log('wrote ' + lines.length + ' released page files');
}
