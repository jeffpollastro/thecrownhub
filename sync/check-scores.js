// check-scores.js
// Crown Hub Score Check (READ ONLY) — compares final scores in Supabase with
// PIAA District XI's power rating site (Gimpware), the official record schools
// report to for playoff seeding. District XI wins over every other website
// (LehighValleyLive, MaxPreps, Arbiter, ScoreStream) for scores and schedules.
// Nothing is written anywhere.
//
// Usage:
//   node check-scores.js                      — current season (from today's date)
//   node check-scores.js --season 2025-2026   — a specific season
//   node check-scores.js --all                — also list upcoming games that differ
//
// It reports:
//   1. Scores District XI has that Supabase is missing
//   2. Scores that disagree
//   3. Played games District XI has that Supabase doesn't have at all
//   4. Played games in Supabase that District XI doesn't list
//   5. Games between two of our teams that only one side entered (possible entry error)
//
// Uses only the public anon key, which can read but not write.
// Research behind this source: ../Research_Score_Sources_2026-12-06.md

require('dotenv').config();
const teams   = require('./team-config');
const { fetchDxiTeam, sameOpponent, ourTeamFor } = require('./dxi');
const { resolveSeason } = require('./season');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;   // read only, on purpose
const SEASON       = resolveSeason();
const SHOW_ALL     = process.argv.includes('--all');
const TODAY        = new Date().toISOString().slice(0, 10);

// ── Supabase (read only) ──────────────────────────────────────────────────────

async function fetchSupabaseGames(season) {
  const url = `${SUPABASE_URL}/rest/v1/schedules?season=eq.${season}` +
              `&select=team_id,game_date,opponent,is_home,outcome,home_score,away_score&limit=5000`;
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
  if (!res.ok) throw new Error(`Supabase read failed (${res.status}): ${await res.text()}`);
  return (await res.json()).map(g => ({
    ...g,
    team_score: g.is_home ? g.home_score : g.away_score,
    opp_score:  g.is_home ? g.away_score : g.home_score
  }));
}

// ── Compare ───────────────────────────────────────────────────────────────────

const fmt = (o, t, p) => (t == null || p == null) ? '(no score)' : `${o || '?'} ${t}-${p}`;

async function main() {
  console.log('\nCrown Hub Score Check (read only)');
  console.log('==================================');
  console.log(`Season ${SEASON}. Official source: PIAA District XI power ratings.\n`);

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Error: SUPABASE_URL and SUPABASE_ANON_KEY must be in .env');
    process.exit(1);
  }

  const supa = await fetchSupabaseGames(SEASON);
  const missingScore = [], disagree = [], notInSupabase = [], notInDxi = [], failed = [], oneSided = [];
  const dxiByTeam = {};   // "Stroudsburg girls" → District XI games
  let dxiFinals = 0, matched = 0;

  for (const team of teams) {
    const label = `${team.school} ${team.gender}`;
    let dxi;
    try {
      dxi = await fetchDxiTeam(team, SEASON);
    } catch (err) {
      failed.push(`${label}: ${err.message}`);
      continue;
    }
    dxiByTeam[label] = dxi;
    const mine = supa.filter(g => g.team_id === team.team_id);

    for (const d of dxi) {
      const played = d.outcome !== null;
      if (played) dxiFinals++;
      if (!played && !SHOW_ALL) continue;

      const sameDay = mine.filter(g => g.game_date === d.game_date);
      const s = sameDay.length > 1
        ? sameDay.find(g => sameOpponent(g.opponent, d.opponent)) || sameDay[0]
        : sameDay[0];

      const line = `${d.game_date}  ${label.padEnd(30)} vs ${d.opponent}`;
      if (!s) {
        notInSupabase.push(`${line}   District XI: ${played ? fmt(d.outcome, d.team_score, d.opp_score) : 'upcoming'}`);
      } else if (!played) {
        continue;
      } else if (s.team_score == null) {
        missingScore.push(`${line}   District XI: ${fmt(d.outcome, d.team_score, d.opp_score)}`);
      } else if (s.team_score !== d.team_score || s.opp_score !== d.opp_score) {
        disagree.push(`${line}   District XI: ${fmt(d.outcome, d.team_score, d.opp_score)}   Supabase: ${fmt(s.outcome, s.team_score, s.opp_score)}`);
      } else {
        matched++;
      }
    }

    // Games Supabase has (already played) that District XI doesn't list.
    for (const s of mine) {
      if (s.game_date >= TODAY && !SHOW_ALL) continue;
      if (!dxi.some(d => d.game_date === s.game_date)) {
        notInDxi.push(`${s.game_date}  ${label.padEnd(30)} vs ${s.opponent}   Supabase: ${fmt(s.outcome, s.team_score, s.opp_score)}`);
      }
    }
  }

  // Games between two of our teams that only one side entered in District XI.
  for (const team of teams) {
    const label = `${team.school} ${team.gender}`;
    for (const d of dxiByTeam[label] || []) {
      if (!d.outcome) continue;
      const other = ourTeamFor(d.opponent, team.gender, teams);
      if (!other || other.school === team.school) continue;
      const theirs = dxiByTeam[`${other.school} ${other.gender}`];
      if (theirs && !theirs.some(g => g.game_date === d.game_date)) {
        oneSided.push(`${d.game_date}  ${label.padEnd(30)} vs ${d.opponent}   ${fmt(d.outcome, d.team_score, d.opp_score)}, but ${other.school} has no game that day`);
      }
    }
  }

  const section = (title, rows, note) => {
    console.log(`${title} (${rows.length})`);
    if (note) console.log(`  ${note}`);
    rows.sort().forEach(r => console.log(`  ${r}`));
    console.log('');
  };

  section('1. Score missing in Supabase', missingScore, 'Scores are shown for the Crown Hub team first.');
  section('2. Scores that disagree', disagree);
  section('3. Games District XI has that Supabase does not', notInSupabase, 'Usually games LehighValleyLive never listed.');
  section('4. Past games in Supabase that District XI does not list', notInDxi, 'Could be a date or opponent mix-up, a non-PIAA opponent, or a postponed game.');
  section('5. Entered by only one of our teams', oneSided, 'District XI is the official record, but its two entries for this game do not agree. Wait for the other school to enter it, or ask the athletic director.');
  if (failed.length) section('Could not read from District XI', failed);

  console.log(`Summary: District XI shows ${dxiFinals} finals for our 14 teams; ${matched} already match Supabase.`);
  console.log('Nothing was changed.\n');
}

main().catch(err => {
  console.error(`\nScore check stopped: ${err.message}\n`);
  process.exit(1);
});
