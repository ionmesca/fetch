// The page over the stand-in for Claude's artifact runtime (host/stand-in.mjs): app/entry.mjs's start, with the
// stand-in as the host.
import { pageConfig, start } from '../app/start.mjs';
import { standIn } from './stand-in.mjs';

const page = pageConfig();
start(standIn(page.config), page);
