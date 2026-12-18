// dxi.js
// Reads PIAA District XI's power rating site (Gimpware): the official record
// schools report to for playoff seeding. Shared by check-scores.js and
// sync-scores.js. District XI wins over every other website for scores and
// schedules. Research: ../Research_Score_Sources_2026-12-06.md

const { withRetry } = require('./retry');
const cheerio = require('cheerio');

const DXI_BASE = 'https://powerranking.gimpsoftware.com/Schedules.php';

// How District XI spells our schools (only where it differs from team-config).
const DXI_SCHOOL_NAME = {
  'East Stroudsburg North': 'East Stroudsburg - North',
  'East Stroudsburg South': 'East Stroudsburg - South',
  'Notre Dame':             'Notre Dame Jr/Sr'
};

// District XI opponent names → the names Crown Hub / LehighValleyLive use.
const OPPONENT_RENAME = {
  'East Stroudsburg - North': 'East Stroudsburg North',
  'East Stroudsburg - South': 'East Stroudsburg South',
  'Notre Dame Jr/Sr':         'Notre Dame-East Stroudsburg'
};

// "Wilson Area (11)(11)" → "Wilson Area"
function cleanOpponent(raw) {
  let name = raw.trim();
  while (/\s*\(\d+\)$/.test(name)) name = name.replace(/\s*\(\d+\)$/, '');
  return OPPONENT_RENAME[name] || name;
}

// Loose name match: "Notre Dame of Green Pond" = "Notre Dame-Green Pond",
// "Carbondale Area" = "Carbondale", "Lehigh Valley Academy Regional Charter School" = "Lehigh Valley Academy".
const FILLER = new Set(['of', 'the', 'area', 'high', 'school', 'hs', 'regional', 'charter', 'senior', 'sr', 'jr']);
function nameKey(s) {
  return (s || '').toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z]+/)
    .filter(w => w && !FILLER.has(w)).join('');
}
function sameOpponent(a, b) {
  const x = nameKey(a), y = nameKey(b);
  return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x));
}

// One team's season from District XI. Each game is from our team's side:
// { game_date, site: 'H'|'A'|'N', opponent, outcome: 'W'|'L'|'T'|null, team_score, opp_score }
async function fetchDxiTeam(team, season) {
  const school = DXI_SCHOOL_NAME[team.school] || team.school;
  const sport  = `Basketball - ${team.gender === 'boys' ? 'Boys' : 'Girls'}`;
  const year   = season.split('-')[1];   // winter 2026-2027 is filed under 2027
  const url    = `${DXI_BASE}?sport=${encodeURIComponent(sport)}&school=${encodeURIComponent(school)}&season=Winter&year=${year}`;

  // District XI sometimes sends GitHub's servers an empty page, so an empty
  // result is retried too before it counts as "no games".
  return withRetry(() => readDxiPage(url, school));
}

async function readDxiPage(url, school) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Crown Hub score sync)' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const $ = cheerio.load(await res.text());

  const games = [];
  $('table tr').each((_, row) => {
    const td = $(row).find('td').map((_, c) => $(c).text().trim()).get();
    if (td.length < 6 || !/^\d{4}-\d{2}-\d{2}$/.test(td[0])) return;
    const [game_date, site, , rawOpp, result, scoreText] = td;
    const outcome = /^[WLT]$/i.test(result) ? result.toUpperCase() : null;
    let team_score = null, opp_score = null;
    const m = scoreText.match(/(\d+)\s*-\s*(\d+)/);
    if (outcome && m) {
      // Winner's score is listed first.
      const hi = parseInt(m[1]), lo = parseInt(m[2]);
      team_score = outcome === 'L' ? lo : hi;
      opp_score  = outcome === 'L' ? hi : lo;
    }
    games.push({ game_date, site: site.toUpperCase(), opponent: cleanOpponent(rawOpp), outcome, team_score, opp_score });
  });
  if (!games.length) throw new Error(`no games found (is "${school}" spelled the way District XI spells it?)`);
  return games;
}

// Which of our teams (if any) is this opponent? Same gender only.
function ourTeamFor(opponent, gender, teams) {
  return teams.find(t => t.gender === gender && sameOpponent(opponent, t.school === 'Notre Dame' ? 'Notre Dame-East Stroudsburg' : t.school)) || null;
}

module.exports = { fetchDxiTeam, cleanOpponent, sameOpponent, ourTeamFor };
