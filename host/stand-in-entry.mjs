// The page over the stand-in for Claude's artifact runtime (host/stand-in.mjs): app/entry.mjs's start, with the
// stand-in as the host. It brings the made-up teams (host/teams.mjs) only when the address asks for them (?teams, or
// ?teams=brought), so the demo and every other check run as the open edition does: with none.
import { pageConfig, start } from '../app/start.mjs';
import { TEAMS_CASE, standIn } from './stand-in.mjs';
import { TEAMS } from './teams.mjs';

const page = pageConfig();
start(standIn(page.config), { ...page, ...(TEAMS_CASE === 'both' || TEAMS_CASE === 'brought' ? { teams: TEAMS } : {}) });
