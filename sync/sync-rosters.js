// sync-rosters.js
// Crown Hub Roster Sync — fetches all 14 team rosters from LehighValleyLive
// and upserts them into Supabase's `rosters` table.
//
// Usage:
//   node sync-rosters.js                        — sync current season (all 14 teams; season comes from today's date)
//   node sync-rosters.js --season 2024-2025     — sync a specific past season
//   node sync-rosters.js --all-seasons          — sync all available seasons
//   node sync-rosters.js --dry-run              — parse only, no Supabase writes
//
// First-time setup (run once in Supabase SQL Editor):
//   ALTER TABLE public.rosters ADD COLUMN IF NOT EXISTS season text;
//   ALTER TABLE public.rosters ADD CONSTRAINT rosters_unique_player
//     UNIQUE (team_id, gender, name, season);

require('dotenv').config();
const cheerio = require('cheerio');
const teams   = require('./team-config');

const SUPABASE_URL       = process.env.SUPABASE_URL;
const SUPABASE_KEY       = process.env.SUPABASE_ANON_KEY;
const SUPABASE_WRITE_KEY = process.env.SUPABASE_SERVICE_KEY || SUPABASE_KEY;

const { resolveSeason, allSeasons } = require('./season');

// Season: --season flag, then SEASON in .env, then worked out from today's date
const SEASON        = resolveSeason();

const DRY_RUN    = process.argv.includes('--dry-run');
const ALL_SEASONS = process.argv.includes('--all-seasons');

// Every season from 2019-2020 through the current one
const ALL_SEASON_YEARS = allSeasons();

// Map English grade words to abbreviations for storage.
const GRADE_MAP = {
  freshman:  'Fr',
  sophomore: 'So',
  junior:    'Jr',
  senior:    'Sr'
};

// ── Scraping ──────────────────────────────────────────────────────────────────

async function scrapeRoster(team, season) {
  // Swap season segment and append /roster
  const url = team.url.replace(/\/season\/[^/]+$/, `/season/${season}/roster`);

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    }
  });

  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

  const html = await res.text();
  if (html.length < 500) throw new Error(`Empty response — roster may not exist for ${season}`);

  const $       = cheerio.load(html);
  const players = [];

  $('table.table-stats tbody tr').each((_, row) => {
    const tds  = $(row).find('td');
    if (tds.length < 4) return;

    const jersey    = $(tds[0]).text().trim() || null;
    const nameEl    = $(tds[1]).find('a');
    const name      = nameEl.length ? nameEl.text().trim() : $(tds[1]).text().trim();
    const gradeRaw  = $(tds[3]).text().trim().toLowerCase();

    // Skip administrative ghost records
    if (!name || name.toLowerCase().includes('delete')) return;

    const grade = GRADE_MAP[gradeRaw] || gradeRaw || null;

    players.push({
      team_id:  team.team_id,
      gender:   team.gender,
      season,
      name,
      grade,
      jersey,
      position: null,   // LehighValleyLive never populates this column
      team:     team.school
    });
  });

  return players;
}

// ── Supabase ──────────────────────────────────────────────────────────────────

async function upsertPlayers(rows) {
  if (!rows.length) return;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/rosters?on_conflict=team_id,gender,name,season`,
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

// ── Main ──────────────────────────────────────────────────────────────────────

async function syncSeason(season) {
  console.log(`\n  Season: ${season}`);
  let total  = 0;
  const errs = [];

  for (const team of teams) {
    process.stdout.write(`    ${team.school} (${team.gender})... `);
    try {
      const players = await scrapeRoster(team, season);
      if (DRY_RUN) {
        console.log(`${players.length} players found (not written).`);
        if (players.length > 0 && season === SEASON) {
          console.log('      Sample:', JSON.stringify(players[0], null, 6));
        }
      } else {
        await upsertPlayers(players);
        total += players.length;
        console.log(`${players.length} players synced.`);
      }
    } catch (err) {
      console.log(`FAILED — ${err.message}`);
      errs.push({ team: `${team.school} (${team.gender})`, error: err.message });
    }
  }

  if (errs.length === teams.length && errs.every(e => e.error.startsWith('HTTP 404'))) {
    console.log(`\n  LehighValleyLive hasn't posted ${season} pages yet. Nothing was changed.`);
    console.log('  This is normal before the season starts. Try again once rosters and schedules are up.');
    return { total: 0, errs: [], notPosted: true };
  }

  if (!DRY_RUN) console.log(`  Season total: ${total} players synced.`);
  return { total, errs };
}

async function main() {
  console.log('\nCrown Hub Roster Sync');
  console.log('======================');
  if (DRY_RUN) console.log('(DRY RUN — nothing written to Supabase)');

  if (!DRY_RUN && (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_URL.includes('YOUR-PROJECT'))) {
    console.error('\nError: Fill in SUPABASE_URL and SUPABASE_ANON_KEY in your .env file.');
    process.exit(1);
  }

  const seasonsToSync = ALL_SEASONS ? ALL_SEASON_YEARS : [SEASON];
  let grand = 0;
  const allErrs = [];

  for (const season of seasonsToSync) {
    const { total, errs } = await syncSeason(season);
    grand += total;
    allErrs.push(...errs);
  }

  if (!DRY_RUN) console.log(`\nDone. ${grand} total players synced to Supabase.`);
  if (allErrs.length) {
    console.log('\nErrors:');
    allErrs.forEach(e => console.log(`  - ${e.team}: ${e.error}`));
    if (!DRY_RUN) process.exit(1);
  } else {
    console.log('');
  }
}

main();
