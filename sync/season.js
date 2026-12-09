// season.js
// Works out the basketball season from today's date so nobody has to edit a
// season setting each November.
//
// Rule: August through December = the season starting this year.
//       January through July      = the season that started last year.
//   Sep 29, 2026 → "2026-2027"      Mar 1, 2027 → "2026-2027"      Jul 1, 2027 → "2026-2027"
//
// Override for one run:  node sync-rosters.js --season 2025-2026
// Override every run:    SEASON=2025-2026 in .env (leave it out normally)

const FIRST_SEASON_START = 2019; // LehighValleyLive has data from 2019-2020 onward

function currentSeason(date = new Date()) {
  const year  = date.getFullYear();
  const start = date.getMonth() >= 7 ? year : year - 1; // getMonth(): 7 = August
  return `${start}-${start + 1}`;
}

// Every season from 2019-2020 through the current one, oldest first.
function allSeasons(date = new Date()) {
  const lastStart = parseInt(currentSeason(date).split('-')[0], 10);
  const seasons = [];
  for (let y = FIRST_SEASON_START; y <= lastStart; y++) seasons.push(`${y}-${y + 1}`);
  return seasons;
}

// Season chosen for this run: --season flag, then SEASON in .env, then today's date.
function resolveSeason(argv = process.argv, env = process.env) {
  const flagIdx = argv.indexOf('--season');
  const arg = argv.find(a => a.startsWith('--season='))?.split('=')[1]
           || (flagIdx !== -1 ? argv[flagIdx + 1] : undefined);
  if (arg && !arg.startsWith('--')) return arg;
  if (env.SEASON) return env.SEASON;
  return currentSeason();
}

module.exports = { currentSeason, allSeasons, resolveSeason };
