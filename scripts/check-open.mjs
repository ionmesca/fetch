// CHECK OPEN. Every file git tracks, read for what must never be in this repository: a real person's full name,
// absolute paths of one machine, live Notion, artifact, Claude session, scheduled-task and Slack IDs, and email addresses outside the
// example domains. Example content is invented (example.com, company.com, made-up IDs such as 0123456789abcdef…, the
// made-up record's people in INVENTED), so none of these has a reason to be here.
//   node scripts/check-open.mjs
// Prints one line per rule, "ok" or "FAIL" with file:line only, never the matched data, and exits 1 on any FAIL. Binary files
// (fonts, pictures) are skipped.
// The words one maintainer must keep out (names of their company, its private repositories and licensed assets, their
// own handle) would name them if written here, so they live in private/check-open.local.json, which git ignores:
//   { "rules": [["what the rule keeps out", "<regular expression>", "<flags>"], …],
//     "firstNames": ["…"],      more first names for the full-name rule (colleagues, say)
//     "allowNames": ["…"] }     full names that may appear
// A local rule can give the public "owner/repo" as its fourth item. Only that rule
// permits the exact install command in the root README. All other checks still run.
// Without that file only the rules below run, and the first line printed says so.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const LOCAL = join(ROOT, 'private/check-open.local.json');
const local = existsSync(LOCAL) ? JSON.parse(readFileSync(LOCAL, 'utf8')) : null;

/** The made-up record's people (host/fixtures.mjs, the tests, the setup references' examples). */
const INVENTED = ['Mo Varga', 'Juno Brandt', 'Lea Okafor', 'Sam Ito', 'Noor Haddad', 'Theo Lind', 'Robin Example', 'Maya Chen', 'Sam Patel', ...(local?.allowNames || [])];
/** Common first names, for the full-name rule: a capitalised word after one of these reads as a person's full name.
 * Names that are also everyday words (Will, Mark, May, Grace…) are left out. */
const FIRST = new Set([
  'Aaron', 'Adam', 'Adrian', 'Ahmed', 'Aisha', 'Alba', 'Alex', 'Alexander', 'Alexandra', 'Ali', 'Alice', 'Alicia', 'Amanda', 'Amelia', 'Amir', 'Amy', 'Andrea', 'Andreas', 'Andrei', 'Andrew', 'Angela', 'Anna', 'Anne', 'Anton', 'Antonio',
  'Ben', 'Benjamin', 'Bianca', 'Bruno', 'Camille', 'Carla', 'Carlos', 'Caroline', 'Catherine', 'Charlotte', 'Chen', 'Chris', 'Christian', 'Christina', 'Claire', 'Clara', 'Daniel', 'Daniela', 'David', 'Diana', 'Diego', 'Dominik',
  'Elena', 'Elias', 'Elisa', 'Elizabeth', 'Ella', 'Emily', 'Emma', 'Eric', 'Erik', 'Eva', 'Fabian', 'Felix', 'Fernando', 'Florian', 'Francesca', 'Francisco', 'Gabriel', 'Gabriela', 'George', 'Georg', 'Giulia', 'Hannah', 'Hans', 'Helen', 'Henrik', 'Hugo',
  'Igor', 'Ines', 'Irina', 'Isabel', 'Isabella', 'Ivan', 'Jakob', 'James', 'Jan', 'Jana', 'Jason', 'Javier', 'Jennifer', 'Jessica', 'Joao', 'Johanna', 'John', 'Jonas', 'Jonathan', 'Jorge', 'Jose', 'Joseph', 'Josh', 'Julia', 'Julian', 'Julien', 'Justin',
  'Karim', 'Karin', 'Kate', 'Katharina', 'Katie', 'Kevin', 'Klaus', 'Laura', 'Lena', 'Leon', 'Leonie', 'Linda', 'Lisa', 'Lucas', 'Lucia', 'Luis', 'Luca', 'Lukas', 'Manuel', 'Marc', 'Marco', 'Maria', 'Marie', 'Mario', 'Marta', 'Martin', 'Mateo', 'Matteo', 'Matthew', 'Max', 'Michael', 'Michelle', 'Miguel', 'Mohammed', 'Monica',
  'Nadia', 'Natalia', 'Nicolas', 'Nicole', 'Niklas', 'Nina', 'Noah', 'Oliver', 'Olivia', 'Omar', 'Oscar', 'Pablo', 'Paola', 'Patrick', 'Paul', 'Paula', 'Pedro', 'Peter', 'Philipp', 'Pierre', 'Priya', 'Rafael', 'Rahul', 'Raphael', 'Rebecca', 'Ricardo', 'Robert', 'Roberto', 'Sara', 'Sarah', 'Sebastian', 'Simon', 'Simone', 'Sofia', 'Sophie', 'Stefan', 'Stefanie', 'Stephanie', 'Steven', 'Susanne',
  'Tanja', 'Thomas', 'Tim', 'Tobias', 'Tom', 'Valentina', 'Vanessa', 'Victor', 'Viktor', 'Yasmin', 'Yusuf', 'Zoe',
  ...(local?.firstNames || []),
]);
const PAIR = /\b([A-Z][a-z]+) ([A-Z][a-z]+(?:-[A-Z][a-z]+)?)\b/g;
/** The first full name on a line that is not one of the made-up people: a known first name and a capitalised word, or
 * any two capitalised words after "DM". */
function fullName(line) {
  for (const m of line.matchAll(PAIR)) {
    const name = `${m[1]} ${m[2]}`, dm = /\bDM $/.test(line.slice(0, m.index));
    if ((FIRST.has(m[1]) || dm) && !INVENTED.includes(name)) return [name];
  }
  return null;
}

const RULES = [
  ...(local?.rules || []).map(([name, source, flags = '', installSource]) => [name, new RegExp(source, flags), installSource]),
  ["no real person's full name (only the made-up record's people)", { match: fullName }],
  ["no absolute path of one machine", /\/Users\/[a-z]|\/home\/[a-z]+\/|[A-Z]:\\Users\\/],
  ['no scheduled-task ID', /\btrig_[A-Za-z0-9]{10,}/],
  ['no Claude session link', /claude\.ai\/code\/session_[a-z0-9_-]{10,}/i],
  ['no artifact link', /claude\.ai\/(?:public\/)?artifacts?\/[0-9a-f]{8}-/],
  ['no Notion page or data source ID', /notion\.so\/(?:[^\s/)'"`]*[-/])?(?!0123456789abcdef|0{8})[0-9a-f]{32}\b|collection:\/\/(?!00000000-0000-4000-8000-)[0-9a-f]{8}-[0-9a-f]{4}-/],
  ['no Slack channel or user ID', /\b[CDU]0[A-Z0-9]{8,10}\b/],
  ['no email address outside example domains', /\b[A-Za-z0-9._%+-]+@(?!(?:example|company)\.(?:com|org)\b)[A-Za-z][A-Za-z0-9-]*\.[A-Za-z0-9.-]*[a-z]{2,}\b/],
];

const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
const found = RULES.map(() => []);
for (const f of files) {
  let buf;
  try { buf = readFileSync(join(ROOT, f)); } catch { continue; } // deleted in the working tree
  if (buf.includes(0)) continue;
  const lines = buf.toString('utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    RULES.forEach(([, rule, installSource], r) => {
      if (installSource && f === 'README.md' && line === `/plugin install fetch --marketplace ${installSource}`) return;
      const m = rule instanceof RegExp ? line.match(rule) : rule.match(line);
      if (m) found[r].push(`${f}:${i + 1}`);
    });
  });
}
console.log(local ? `private word list: ${local.rules?.length || 0} rules from private/check-open.local.json` : 'private word list: none (private/check-open.local.json is absent), generic rules only');
let fails = 0;
RULES.forEach(([name], r) => {
  if (found[r].length) fails++;
  console.log(found[r].length ? 'FAIL' : 'ok  ', name, found[r].length ? `\n  ${found[r].slice(0, 20).join('\n  ')}` : '');
});
console.log(`${files.length} tracked files read`);
process.exit(fails ? 1 : 0);
