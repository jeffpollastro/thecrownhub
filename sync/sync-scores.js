// sync-scores.js
// Crown Hub Score Sync — writes final scores from PIAA District XI (the
// official record) into Supabase's `schedules` table.
//
// Runs AFTER sync-schedules.js (see "Run Schedule Sync.command"), so District XI
// always has the last word on scores. LehighValleyLive still supplies game times
// and rosters, which District XI doesn't publish.
//
// What it does, for played games only:
//   - Fills in or corrects the score and W/L on games Supabase already has
//   - Corrects home/away when District XI says H or A (neutral games are left alone)
//   - Adds played games Supabase doesn't have at all
// What it never does: delete rows, change dates or opponents, touch upcoming games.
// A game between two of our teams is written only when both schools' District XI
// entries agree; otherwise it is listed for follow-up.
//
// Usage:
//   node sync-scores.js                      — current season
//   node sync-scores.js --dry-run            — show what would change, write nothing
//   node sync-scores.js --season 2025-2026   — a specific season

require('dotenv').config();
const { warn } = require('./retry');
const teams = require('./team-config');
const { resolveSeason } = require('./season');
const { fetchDxiTeam, sameOpponent, ourTeamFor } = require('./dxi');

const SUPABASE_URL = process.env.SUPABASE_URL;
const READ_KEY     = process.env.SUPABASE_ANON_KEY;
const WRITE_KEY    = process.env.SUPABASE_SERVICE_KEY;
const SEASON       = resolveSeason();
const DRY_RUN      = process.argv.includes('--dry-run');

const headers = key => ({ apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' });

async function readSchedules() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/schedules?season=eq.${SEASON}&select=id,team_id,game_date,opponent,is_home,outcome,home_score,away_score&limit=5000`,
    { headers: headers(READ_KEY) });
  if (!res.ok) throw new Error(`Supabase read failed (${res.status}): ${await res.text()}`);
  return res.json();
}

async function updateRow(id, fields) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/schedules?id=eq.${id}`,
    { method: 'PATCH', headers: headers(WRITE_KEY), body: JSON.stringify(fields) });
  if (!res.ok) throw new Error(`update failed (${res.status}): ${await res.text()}`);
}

async function insertRow(row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/schedules`,
    { method: 'POST', headers: headers(WRITE_KEY), body: JSON.stringify(row) });
  if (!res.ok) throw new Error(`insert failed (${res.status}): ${await res.text()}`);
}

// Spell a new opponent the way Supabase already does, if it appears anywhere.
function existingSpelling(name, rows) {
  const hit = rows.find(r => sameOpponent(r.opponent, name));
  return hit ? hit.opponent : name;
}

const score = (o, t, p) => `${o} ${t}-${p}`;

async function main() {
  console.log('\nCrown Hub Score Sync (PIAA District XI)');
  console.log('========================================');
  if (DRY_RUN) console.log('(DRY RUN: nothing written to Supabase)');
  console.log(`Season ${SEASON}\n`);

  if (!SUPABASE_URL || !READ_KEY || (!DRY_RUN && !WRITE_KEY)) {
    console.error('Error: .env needs SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_KEY.');
    process.exit(1);
  }

  const rows = await readSchedules();

  // Read every team from District XI first, so games between two of our teams can be cross-checked.
  const dxi = {}, failed = [];
  for (const team of teams) {
    try { dxi[team.team_id] = await fetchDxiTeam(team, SEASON); }
    catch (err) { failed.push(`${team.school} ${team.gender}: ${err.message}`); }
  }

  const changes = [], held = [], errors = [], duplicates = [];
  let unchanged = 0;

  for (const team of teams) {
    const games = dxi[team.team_id];
    if (!games) continue;
    const label = `${team.school} ${team.gender}`;
    const mine  = rows.filter(r => r.team_id === team.team_id);

    for (const d of games) {
      if (!d.outcome || d.team_score == null) continue;   // not played yet

      // Game against another of our teams: both entries must agree.
      const other = ourTeamFor(d.opponent, team.gender, teams);
      if (other && other.team_id !== team.team_id) {
        const theirs = (dxi[other.team_id] || []).find(g => g.game_date === d.game_date);
        if (!theirs || theirs.team_score !== d.opp_score || theirs.opp_score !== d.team_score) {
          held.push(`${d.game_date}  ${label} vs ${d.opponent}: ${score(d.outcome, d.team_score, d.opp_score)}, ` +
                    (theirs ? `but ${other.school} entered ${score(theirs.outcome, theirs.team_score, theirs.opp_score)}` : `but ${other.school} has not entered it`));
          continue;
        }
      }

      const sameDay = mine.filter(r => r.game_date === d.game_date);
      const row = sameDay.length > 1 ? (sameDay.find(r => sameOpponent(r.opponent, d.opponent)) || null) : sameDay[0];
      if (sameDay.length > 1 && !row) {
        held.push(`${d.game_date}  ${label} vs ${d.opponent}: Supabase has ${sameDay.length} games that day and none match by name`);
        continue;
      }

      const line = `${d.game_date}  ${label.padEnd(30)} vs ${d.opponent}`;
      const twins = sameDay.filter(r => sameOpponent(r.opponent, d.opponent));
      if (twins.length > 1) {
        duplicates.push(`${line}   Supabase has it ${twins.length} times: ${twins.map(r => `"${r.opponent}"`).join(', ')}`);
      }
      try {
        if (!row) {
          const is_home = d.site === 'H';
          const newRow = {
            team_id: team.team_id, gender: team.gender, season: SEASON,
            game_date: d.game_date, game_time: null, location: null,
            opponent: existingSpelling(d.opponent, rows), is_home, outcome: d.outcome,
            home_score: is_home ? d.team_score : d.opp_score,
            away_score: is_home ? d.opp_score  : d.team_score
          };
          changes.push(`${line}   ADD game, ${score(d.outcome, d.team_score, d.opp_score)}`);
          if (!DRY_RUN) await insertRow(newRow);
          continue;
        }

        const is_home = d.site === 'H' ? true : d.site === 'A' ? false : row.is_home;
        const fields = {
          is_home, outcome: d.outcome,
          home_score: is_home ? d.team_score : d.opp_score,
          away_score: is_home ? d.opp_score  : d.team_score
        };
        const same = row.is_home === fields.is_home && row.outcome === fields.outcome &&
                     row.home_score === fields.home_score && row.away_score === fields.away_score;
        if (same) { unchanged++; continue; }

        const was = row.home_score == null ? 'no score'
          : score(row.outcome || '?', row.is_home ? row.home_score : row.away_score, row.is_home ? row.away_score : row.home_score);
        const homeNote = row.is_home !== is_home ? `, home/away corrected to ${is_home ? 'home' : 'away'}` : '';
        changes.push(`${line}   ${score(d.outcome, d.team_score, d.opp_score)} (was ${was}${homeNote})`);
        if (!DRY_RUN) await updateRow(row.id, fields);
      } catch (err) {
        errors.push(`${line}: ${err.message}`);
      }
    }
  }

  const list = (title, items) => {
    console.log(`${title} (${items.length})`);
    items.sort().forEach(i => console.log(`  ${i}`));
    console.log('');
  };
  list(DRY_RUN ? 'Would update' : 'Updated', changes);
  if (held.length)   list('Held back, not written (District XI entries disagree)', held);
  if (duplicates.length) list('Possible duplicate games (delete the extra row in Supabase; the sync never deletes)', duplicates);
  if (failed.length) list('Could not read from District XI', failed);
  if (errors.length) list('Errors', errors);
  console.log(`${unchanged} games already matched District XI.`);
  console.log(DRY_RUN ? 'Nothing was changed.\n' : 'Done.\n');
  // A failed write fails the run. District XI not answering only warns: nothing
  // was changed, and the next run tries again.
  if (errors.length) process.exitCode = 1;
  else if (failed.length) warn(`District XI did not answer for ${failed.length} teams. Their scores wait for the next run.`);
}

main().catch(err => {
  console.error(`\nScore sync stopped: ${err.message}\n`);
  process.exit(1);
});
