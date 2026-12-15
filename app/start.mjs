// START. The page over a host: the config and the colleague directory read from the page's markup, the record opened
// over the host (app/record/index.mjs, openRecord), and the page started on it (main.js, startPage). The host is the
// seam: app/entry.mjs passes Claude's artifact runtime (window.claude), host/stand-in-entry.mjs the stand-in. The
// teams are the build's (its edition's, app/sets.mjs: none in the open build) unless the caller brings others: the
// stand-in brings its made-up ones when a check asks.
import { openRecord } from './record/index.mjs';
import { startPage } from './main.js';

/** The config block (between the TODAY_CONFIG markers, id today-config) and the colleague directory (id today-people)
 * in the page's markup. The ids stay as people's published pages carry them. */
export const pageConfig = () => ({
  config: JSON.parse(document.getElementById('today-config').textContent),
  directory: JSON.parse(document.getElementById('today-people')?.textContent || '{}'),
});
/** Opens the record over `host` and starts the page on it, with `teams` when the caller brings them. */
export function start(host, { config, directory, teams } = pageConfig()) { startPage(openRecord(host, config, { directory }), { ...(teams ? { teams } : {}), config }); }
