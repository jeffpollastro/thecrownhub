// team-config.js
// Crown Hub team entries — one per school per gender.
// To update for a new season, change SEASON in your .env file. That's it.

require('dotenv').config();
const SEASON = process.env.SEASON || '2025-2026';
const BASE = 'https://highschoolsports.lehighvalleylive.com/school';

// Supabase team UUIDs from teams_v2 table.
// NOTE: ES North boys UUID appears as df533218 in some docs and df533216 in the
// console scraper — verify in Supabase teams_v2 if games don't link correctly.

module.exports = [
  // ── Pocono Mountain West ─────────────────────────────────────────────────
  {
    school: 'Pocono Mountain West',
    gender: 'boys',
    team_id: '8934998f-21b3-4d83-82dd-e897be33dda1',
    url: `${BASE}/tobyhanna-township-pocono-mountain-west/boysbasketball/season/${SEASON}`
  },
  {
    school: 'Pocono Mountain West',
    gender: 'girls',
    team_id: 'faa24270-baea-44c5-acc6-e19491ccf808',
    url: `${BASE}/tobyhanna-township-pocono-mountain-west/girlsbasketball/season/${SEASON}`
  },

  // ── Pocono Mountain East ──────────────────────────────────────────────────
  {
    school: 'Pocono Mountain East',
    gender: 'boys',
    team_id: 'e1d0f5f8-6fd4-4b9c-b552-6e82a142ba1f',
    url: `${BASE}/pocono-township-pocono-mountain-east/boysbasketball/season/${SEASON}`
  },
  {
    school: 'Pocono Mountain East',
    gender: 'girls',
    team_id: '56775395-5432-43f2-a14e-d39f61b19179',
    url: `${BASE}/pocono-township-pocono-mountain-east/girlsbasketball/season/${SEASON}`
  },

  // ── Pleasant Valley ───────────────────────────────────────────────────────
  {
    school: 'Pleasant Valley',
    gender: 'boys',
    team_id: '4792f2e7-f835-48b5-988f-5e423b0fb1c2',
    url: `${BASE}/chestnuthill-township-pleasant-valley/boysbasketball/season/${SEASON}`
  },
  {
    school: 'Pleasant Valley',
    gender: 'girls',
    team_id: '006f89ab-e87a-40da-8cdb-b21be7732609',
    url: `${BASE}/chestnuthill-township-pleasant-valley/girlsbasketball/season/${SEASON}`
  },

  // ── Stroudsburg ───────────────────────────────────────────────────────────
  {
    school: 'Stroudsburg',
    gender: 'boys',
    team_id: 'acf36ae2-e549-4198-929d-d4b686bc8821',
    url: `${BASE}/stroudsburg-stroudsburg/boysbasketball/season/${SEASON}`
  },
  {
    school: 'Stroudsburg',
    gender: 'girls',
    team_id: 'e5a83ee9-6a66-42de-b18b-ccdf6df7b941',
    url: `${BASE}/stroudsburg-stroudsburg/girlsbasketball/season/${SEASON}`
  },

  // ── East Stroudsburg North ────────────────────────────────────────────────
  {
    school: 'East Stroudsburg North',
    gender: 'boys',
    team_id: 'df533216-2ae0-494d-95eb-f54c343fe01f',
    url: `${BASE}/delaware-township-east-stroudsburg-north/boysbasketball/season/${SEASON}`
  },
  {
    school: 'East Stroudsburg North',
    gender: 'girls',
    team_id: '2be8eac2-b108-4fc9-81a0-3502551c193c',
    url: `${BASE}/delaware-township-east-stroudsburg-north/girlsbasketball/season/${SEASON}`
  },

  // ── East Stroudsburg South ────────────────────────────────────────────────
  {
    school: 'East Stroudsburg South',
    gender: 'boys',
    team_id: '48625c8f-315e-4f0f-94ad-7878e71632e4',
    url: `${BASE}/east-stroudsburg-east-stroudsburg-south/boysbasketball/season/${SEASON}`
  },
  {
    school: 'East Stroudsburg South',
    gender: 'girls',
    team_id: 'aef53321-c5b7-4e2e-9a40-02fdc02e3f8e',
    url: `${BASE}/east-stroudsburg-east-stroudsburg-south/girlsbasketball/season/${SEASON}`
  },

  // ── Notre Dame ────────────────────────────────────────────────────────────
  {
    school: 'Notre Dame',
    gender: 'boys',
    team_id: 'f6ca9c1c-884e-467b-a331-afcd006a8b96',
    url: `${BASE}/east-stroudsburg-notre-dame-east-stroudsburg/boysbasketball/season/${SEASON}`
  },
  {
    school: 'Notre Dame',
    gender: 'girls',
    team_id: 'f1f24266-3112-4bd3-9fb0-8344cce2b4e4',
    url: `${BASE}/east-stroudsburg-notre-dame-east-stroudsburg/girlsbasketball/season/${SEASON}`
  }
];
