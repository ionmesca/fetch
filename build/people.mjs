// THE COLLEAGUE DIRECTORY, for a build. The page shows a face and a title for a person its directory knows, and
// initials for everyone else (app/start.mjs reads the directory from the page, app/record/shape.mjs matches on it).
// This repository ships none. An edition's build names its own:
//   FETCH_PEOPLE=<path>   a JSON file, { "<first name>": { name, title, img } }: the person's full name, their title,
//                         and a picture as a URL the page can show (a data: URL). It goes into today-people.js whole.
// Interface: directory(path = FETCH_PEOPLE) → that object, or {} when no path is given.
import { readFileSync } from 'node:fs';

export function directory(path = process.env.FETCH_PEOPLE) {
  if (!path) return {};
  let people;
  try { people = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { throw new Error(`FETCH_PEOPLE: no directory could be read from that file (${e.code || e.name}).`); }
  const entries = people && typeof people === 'object' && !Array.isArray(people) ? Object.values(people) : null;
  if (!entries || entries.some((p) => !p || typeof p !== 'object' || typeof p.name !== 'string')) throw new Error('FETCH_PEOPLE: a directory is { "<first name>": { name, title, img } }.');
  return people;
}
