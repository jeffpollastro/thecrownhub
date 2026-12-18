// sync-schedules.js
// Crown Hub Schedule Sync — fetches team schedules from LehighValleyLive
// and upserts them directly into Supabase's `schedules` table.
// No CSV, no Google Sheets, no SQL editor.
//
// Usage:
//   node sync-schedules.js                        — sync current season (all 14 teams; season comes from today's date)
//   node sync-schedules.js --season 2024-2025     — sync a specific past season
//   node sync-schedules.js --all-seasons          — sync all available seasons (2019-2020 onward)
//   node sync-schedules.js --dry-run              — parse only, no Supabase writes
//
// First-time setup:
//   1. Copy .env.example to .env and fill in SUPABASE_URL + SUPABASE_ANON_KEY
//   2. Run this SQL once in Supabase SQL Editor to prepare the schedules table:
//
//      ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS season text;
//      ALTER TABLE public.schedules ADD CONSTRAINT schedules_unique_game
//        UNIQUE (team_id, game_date, opponent);
//
//   3. Run: node sync-schedules.js --dry-run   (verify output looks right)
//   4. Run: node sync-schedules.js             (live sync)

require('dotenv').config();
const { withRetry, warn } = require('./retry');
const cheerio = require('cheerio');
const teams   = require('./team-config');
const { sameOpponent } = require('./dxi');

const SUPABASE_URL      = process.env.SUPABASE_URL;
const SUPABASE_KEY      = process.env.SUPABASE_ANON_KEY;
// Service key bypasses RLS — required for INSERT/UPDATE from a local script
const SUPABASE_WRITE_KEY = process.env.SUPABASE_SERVICE_KEY || SUPABASE_KEY;

const { resolveSeason, allSeasons } = require('./season');

// Season: --season flag, then SEASON in .env, then worked out from today's date
const SEASON    = resolveSeason();

const DRY_RUN    = process.argv.includes('--dry-run');
const ALL_SEASONS = process.argv.includes('--all-seasons');

// Seasons available on LehighValleyLive: 2019-2020 through the current one.
const ALL_SEASON_YEARS = allSeasons();

// ── Date helpers ─────────────────────────────────────────────────────────────

// Infer the full year for a month number given "2025-2026".
// Sep–Dec → first year (2025).  Jan–Jun → second year (2026).
function inferYear(month, season) {
  const parts     = season.split('-');
  const startYear = parseInt(parts[0]);
  return month >= 9 ? startYear : startYear + 1;
}

// "Sat, 11/29"  →  "2025-11-29"
function parseDate(rawDate, season) {
  const match = rawDate.match(/(\d{1,2})\/(\d{1,2})/);
  if (!match) return null;
  const month = parseInt(match[1]);
  const day   = parseInt(match[2]);
  const year  = inferYear(month, season);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// "7pm", "7:30pm", "4:15 PM", "TBA"  →  "19:00:00"  or  null
function parseTime(rawTime) {
  const clean = (rawTime || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!clean || clean === 'tba' || clean === 'tbd') return null;
  const match = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (!match) return null;
  let hours  = parseInt(match[1]);
  const mins = match[2] ? parseInt(match[2]) : 0;
  if (match[3] === 'pm' && hours !== 12) hours += 12;
  if (match[3] === 'am' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
}

// ── Scraping ──────────────────────────────────────────────────────────────────

async function scrapeTeam(team, season) {
  // Build the season-specific URL by replacing the season segment
  const url = team.url.replace(/\/season\/[^/]+$/, `/season/${season}`);

  // LehighValleyLive often times out for GitHub's servers; try up to 3 times.
  // A 404 means the page isn't posted, so that one isn't retried.
  const res = await withRetry(async () => {
    const r = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(30000)
    });
    if (!r.ok) {
      const err = new Error(`HTTP ${r.status} for ${url}`);
      if (r.status === 404) err.noRetry = true;
      throw err;
    }
    return r;
  });

  const html = await res.text();
  if (html.length < 500) throw new Error(`Empty response — season ${season} may not exist for this team`);

  const $      = cheerio.load(html);
  const parsed = [];

  $('div.schedule.card table.table tbody tr').each((_, row) => {
    const tds = $(row).find('td');
    if (tds.length < 3) return;

    // Column 0: date
    const rawDate = $(tds[0]).find('div').first().text().trim();

    // Column 1: home/away indicator + opponent name
    const homeAwayText = $(tds[1]).find('span.mr-2').text().trim();  // "vs" or "@"
    const opponent     = $(tds[1]).find('span.ml-1').text().trim();

    // Column 2: result (completed game) or time (upcoming game)
    const resultSpan  = $(tds[2]).find('span.win, span.loss, span.tie');
    const isCompleted = resultSpan.length > 0;

    const outcome   = isCompleted ? resultSpan.text().trim().toUpperCase()[0] : null;  // W / L / T
    const scoreText = isCompleted ? $(tds[2]).find('div.text-nowrap').text().trim() : '';
    const rawTime   = !isCompleted ? $(tds[2]).text().replace(/\s+/g, ' ').trim() : '';

    if (!rawDate || !opponent) return;

    const game_date = parseDate(rawDate, season);
    if (!game_date) return;

    const game_time = parseTime(rawTime);
    const is_home   = homeAwayText.toLowerCase() === 'vs';

    // LehighValleyLive always shows the winner's score first.
    // Use outcome to assign the correct score to each team.
    let home_score = null;
    let away_score = null;
    if (scoreText && outcome) {
      const m = scoreText.match(/(\d+)\s*[-–]\s*(\d+)/);
      if (m) {
        const first  = parseInt(m[1]);
        const second = parseInt(m[2]);
        // Winner's score is first; loser's score is second
        const team_score = outcome === 'L' ? second : first;
        const opp_score  = outcome === 'L' ? first  : second;
        home_score = is_home ? team_score : opp_score;
        away_score = is_home ? opp_score  : team_score;
      }
    }

    parsed.push({
      team_id:    team.team_id,
      gender:     team.gender,
      season,                        // e.g. "2025-2026"
      game_date,
      game_time,
      opponent,
      is_home,
      outcome,
      home_score,
      away_score,
      location:   null               // LehighValleyLive doesn't expose venue details
    });
  });

  return parsed;
}

// ── Supabase ──────────────────────────────────────────────────────────────────

// A game District XI already added under its own spelling ("Notre Dame of Green Pond")
// must not come back as a second row under ours ("Notre Dame-Green Pond"): the upsert key
// includes the opponent's name, so reuse the spelling already stored for that day.
async function matchExistingSpelling(team, season, rows) {
  if (!rows.length) return;
  const url = `${SUPABASE_URL}/rest/v1/schedules?select=game_date,opponent` +
    `&team_id=eq.${team.team_id}&season=eq.${encodeURIComponent(season)}`;
  const res = await fetch(url, { headers: { apikey: SUPABASE_WRITE_KEY, Authorization: `Bearer ${SUPABASE_WRITE_KEY}` } });
  if (!res.ok) throw new Error(`Supabase read failed (${res.status}): ${await res.text()}`);
  const stored = await res.json();
  for (const r of rows) {
    const twin = stored.find(x => x.game_date === r.game_date && x.opponent !== r.opponent && sameOpponent(x.opponent, r.opponent));
    if (twin) r.opponent = twin.opponent;
  }
}

async function upsertGames(rows) {
  if (!rows.length) return;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/schedules?on_conflict=team_id,game_date,opponent`,
    {
      method:  'POST',
      headers: {
        'apikey':        SUPABASE_WRITE_KEY,
        'Authorization': `Bearer ${SUPABASE_WRITE_KEY}`,
        'Content-Type':  'application/json',
        'Prefer':        'resolution=merge-duplicates'
      },
      body: JSON.stringify(rows)
    }
  );
  if (!res.ok) {
    throw new Error(`Supabase upsert failed (${res.status}): ${await res.text()}`);
  }
}

// ── Validation ────────────────────────────────────────────────────────────────

async function syncSeason(season) {
  console.log(`\n  Season: ${season}`);
  let totalGames = 0;
  const errors   = [];

  for (const team of teams) {
    process.stdout.write(`    ${team.school} (${team.gender})... `);
    try {
      let rows;
      try {
        rows = await scrapeTeam(team, season);
      } catch (err) {
        err.sourceError = true;   // LehighValleyLive didn't answer; nothing was written
        throw err;
      }
      if (DRY_RUN) {
        console.log(`${rows.length} games found (not written).`);
        if (rows.length > 0 && season === SEASON) {
          console.log('      Sample:', JSON.stringify(rows[0], null, 6));
        }
      } else {
        await matchExistingSpelling(team, season, rows);
        await upsertGames(rows);
        totalGames += rows.length;
        console.log(`${rows.length} games synced.`);
      }
    } catch (err) {
      console.log(`FAILED — ${err.message}`);
      errors.push({ team: `${team.school} (${team.gender})`, error: err.message, sourceError: !!err.sourceError });
    }
  }

  if (errors.length === teams.length && errors.every(e => e.error.startsWith('HTTP 404'))) {
    console.log(`\n  LehighValleyLive hasn't posted ${season} pages yet. Nothing was changed.`);
    console.log('  This is normal before the season starts. Try again once rosters and schedules are up.');
    return { totalGames: 0, errors: [], notPosted: true };
  }

  if (!DRY_RUN) {
    console.log(`  Season total: ${totalGames} games synced.`);
  }
  return { totalGames, errors };
}

async function main() {
  console.log('\nCrown Hub Schedule Sync');
  console.log('========================');
  if (DRY_RUN) console.log('(DRY RUN — nothing written to Supabase)');

  if (!DRY_RUN) {
    if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_URL.includes('YOUR-PROJECT')) {
      console.error('\nError: Fill in SUPABASE_URL and SUPABASE_ANON_KEY in your .env file.');
      process.exit(1);
    }
  }

  const seasonsToSync = ALL_SEASONS ? ALL_SEASON_YEARS : [SEASON];
  let grandTotal = 0;
  const allErrors = [];

  for (const season of seasonsToSync) {
    const { totalGames, errors } = await syncSeason(season);
    grandTotal += totalGames;
    allErrors.push(...errors);
  }

  if (!DRY_RUN) {
    console.log(`\nDone. ${grandTotal} total games synced to Supabase.`);
  }

  if (allErrors.length) {
    console.log('\nErrors encountered:');
    allErrors.forEach(e => console.log(`  - ${e.team}: ${e.error}`));
    // Only a failed write to Supabase fails the run. If LehighValleyLive just didn't
    // answer, the run passes with a warning: District XI scores still go in next,
    // and the next run tries LehighValleyLive again.
    const writeErrors = allErrors.filter(e => !e.sourceError);
    if (writeErrors.length) {
      if (!DRY_RUN) process.exit(1);
    } else {
      warn(`LehighValleyLive did not answer for ${allErrors.length} of ${teams.length} teams. Game times and new schedule changes wait for the next run.`);
    }
  } else {
    console.log('');
  }
}

main();
