// MADE-UP TEAMS, for the stand-in and the checks. Test data only: five invented teams, written as an edition's brand
// adapter would write its `teams` (brand/index.mjs), with small drawings made here for this file. No page a person
// opens holds them, and the stand-in brings them only when its address asks (host/stand-in.mjs, ?teams): the demo and
// every other check run without teams, as the open edition does.
//   MADE_UP     the five as an adapter gives them: { name, cut, folder }
//   TEAMS       the same after the build's own check (build/folders.mjs, editionTeams), as the page takes them
//   AREA_TEAMS  the made-up record's `Area team` for each of its areas (host/fixtures.mjs writes it on the rows when
//               asked): two areas of one team, an area named as its team, an area whose team no edition brings, and
//               areas with none
import { editionTeams } from '../build/folders.mjs';

const INK = '#20283C', CREAM = '#FFFCF1', GOLD = '#FFD878', RED = '#F77D71';
/** A cut on the 24 grid, in the hand the page's doodles are drawn in: one ink line, round at joins and ends. */
const cut = (shapes) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;

export const MADE_UP = [
  { name: 'Lighthouse', // a custom folder picture: one path on the 24 grid
    cut: cut(`<path d="M2 6.5L6.5 8M2 12.5L6.5 11M22 6.5L17.5 8M22 12.5L17.5 11" stroke="#815518"/><path d="M8.6 12L7 22H17L15.4 12Z" fill="${CREAM}"/><path d="M8.1 15.2H15.9L16.4 18.6H7.6Z" fill="${RED}"/><path d="M8.3 7H15.7V12H8.3Z" fill="${GOLD}"/><path d="M7 7L12 2.5L17 7Z" fill="${RED}"/><path d="M6.6 12H17.4"/>`),
    folder: { d: 'M9 11L7.5 21H16.5L15 11ZM8.5 6H15.5V11H8.5ZM7 6L12 2L17 6M8.4 15.5H15.6M3 6L5.5 7.5M21 6L18.5 7.5' } },
  { name: 'Boats & Kites', // one of the page's own pictures, by name
    cut: cut(`<path d="M12 3L18.5 13H12Z" fill="#A9D6FA"/><path d="M12 6L6.5 13H12Z" fill="${CREAM}"/><path d="M3 13H21L17.5 19H6.5Z" fill="${RED}"/><path d="M2 22Q4.5 20 7 22T12 22T17 22T22 22" stroke="#255883"/>`),
    folder: 'Boat' },
  { name: 'Orchard',
    cut: cut(`<path d="M12 8.2C9 5.8 3.5 7.2 3.5 13C3.5 18 7 22 9.6 22Q11 22 12 21.2Q13 22 14.4 22C17 22 20.5 18 20.5 13C20.5 7.2 15 5.8 12 8.2Z" fill="${RED}"/><path d="M12 8.2Q12 5 13.2 2.6"/><path d="M13.4 5.6Q16.6 2 20 4Q18 7.8 13.4 5.6Z" fill="#A5E1C5"/>`),
    folder: 'Pear' },
  { name: 'Night Owls',
    cut: cut(`<path d="M4 9L3.4 3.4L8 6Q12 4.6 16 6L20.6 3.4L20 9Q21.4 17 17.4 20.4Q12 23 6.6 20.4Q2.6 17 4 9Z" fill="#CDC4F6"/><circle cx="8.4" cy="11.4" r="3.1" fill="${CREAM}"/><circle cx="15.6" cy="11.4" r="3.1" fill="${CREAM}"/><circle cx="8.9" cy="11.7" r="1.1" fill="${INK}" stroke="none"/><circle cx="15.1" cy="11.7" r="1.1" fill="${INK}" stroke="none"/><path d="M12 14L10.7 16.6H13.3Z" fill="${GOLD}"/>`),
    folder: 'Moon' },
  { name: 'Hiring', // a team named as its area
    cut: cut(`<path d="M9 2.4L12 7L15 2.4" stroke="#255883"/><rect x="4" y="7" width="16" height="14.6" rx="3" fill="#A5E1C5"/><circle cx="12" cy="12.4" r="2.5" fill="#FFDBC5"/><path d="M7.6 18.8Q12 14 16.4 18.8Z" fill="${CREAM}"/>`),
    folder: 'People' },
];
export const TEAMS = editionTeams(MADE_UP);
export const AREA_TEAMS = { 'Design system': 'Lighthouse', Dashboard: 'Lighthouse', Website: 'Boats & Kites', Planning: 'Orchard', 'Help centre': 'Night Owls', Hiring: 'Hiring', Feedback: 'Welcome Crew' };
