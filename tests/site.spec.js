// The Crown Hub: smoke tests. Run with: npm test
const { test, expect } = require('@playwright/test');

const pages = ['/', '/scores/', '/schedules/', '/standings/', '/schools/', '/news/', '/about/', '/sponsor/'];
const schools = ['east-stroudsburg-north', 'east-stroudsburg-south', 'pleasant-valley', 'pocono-mountain-east', 'pocono-mountain-west', 'stroudsburg', 'notre-dame'];

for (const width of [1280, 375]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const p of pages) {
      test(`${p} loads with no errors and no sideways scroll`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(p);
        await page.waitForLoadState('networkidle');
        expect(errors).toEqual([]);
        await expect(page.locator('.loading.err')).toHaveCount(0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        await expect(page.locator('body')).not.toContainText('College Bound');
      });
    }

    test('every school page has the same sections', async ({ page }) => {
      for (const s of schools) {
        await page.goto(`/schools/${s}/`);
        await expect(page.locator('#ledger li').first()).not.toHaveClass(/loading/, { timeout: 15000 });
        for (const sel of ['.shero h1', '#shStats .hs', '#ledger', '#roster', '.sec-h']) await expect(page.locator(sel).first()).toBeVisible();
      }
    });
  });
}

test('standings show all seven schools in each table', async ({ page }) => {
  await page.goto('/standings/');
  await expect(page.locator('table.stand').first()).toBeVisible({ timeout: 15000 });
  for (const t of await page.locator('table.stand').all()) await expect(t.locator('tbody tr:not(.sep)')).toHaveCount(7);
});

test('every nav link resolves', async ({ page, request }) => {
  await page.goto('/');
  const hrefs = await page.locator('header a, footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => h.startsWith('/')));
  for (const h of new Set(hrefs)) expect((await request.get(h)).status(), h).toBe(200);
});

test('old Weblium links forward', async ({ page }) => {
  await page.goto('/high-schools-athletics/pmw-panthers-athletics/');
  await expect(page).toHaveURL(/\/schools\/pocono-mountain-west\/$/);
  await page.goto('/blog/pocono-mountain-east-cardinals-basketball-senior-spotlight-and-new-leadership/');
  await expect(page).toHaveURL(/\/news\/pocono-mountain-east-cardinals/);
});

test('school page switches team and looks back at past seasons', async ({ page }) => {
  await page.goto('/schools/pocono-mountain-west/');
  await expect(page.locator('#ledger li.w, #ledger li.l, #ledger li.u').first()).toBeVisible();
  await page.click('[data-sg=G]');
  await expect(page.locator('#seasonH')).toHaveText(/girls season/i);
  await expect(page).toHaveURL(/team=girls/);
  await page.selectOption('#shSeason', '2024-2025');
  await expect(page.locator('#seasonH')).toHaveText(/2024-25 girls season/i);
  await expect(page).toHaveURL(/season=2024-2025/);
  await expect(page.locator('#ledger li.w, #ledger li.l').first()).toBeVisible(); // a finished season has results
  await expect(page.locator('#roster li:not(.loading)').first()).toBeVisible();
  // a shared link opens the same view
  await page.goto('/schools/stroudsburg/?team=girls&season=2019-2020');
  await expect(page.locator('#shSeason')).toHaveValue('2019-2020');
  await expect(page.locator('[data-sg=G]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ledger li.w, #ledger li.l').first()).toBeVisible();
});

// ---------- sport-ready groundwork ----------
const schoolData = require('../src/_data/schools.js');
const sportsData = require('../src/_data/sports.js');
const team = (id, g) => schoolData.find((s) => s.id === id).teams.basketball[g];

// Made-up games so the tie rules can be checked without waiting for real ones:
// Stroudsburg beats ES South, then Stroudsburg and PM East finish level (boys).
function fakeSchedule() {
  const row = (id, opp, home, hs, as, d) => ({ team_id: team(id, 'B'), gender: 'boys', game_date: d, game_time: '19:00:00', opponent: opp, is_home: home, outcome: null, home_score: hs, away_score: as });
  return [
    row('str', 'East Stroudsburg South', true, 60, 50, '2026-12-01'),
    row('ess', 'Stroudsburg', false, 60, 50, '2026-12-01'),
    row('str', 'Pocono Mountain East', true, 45, 45, '2026-12-03'),
    row('pme', 'Stroudsburg', false, 45, 45, '2026-12-03'),
  ];
}
async function fakeData(page, { ties }) {
  await page.route(/\/rest\/v1\/schedules/, (r) => r.fulfill({ json: fakeSchedule() }));
  await page.route(/\/rest\/v1\/rosters/, (r) => r.fulfill({ json: [] }));
  if (ties) // pretend basketball is a sport that can end tied, so the tie code runs on real pages
    await page.route(/\/(standings|schools\/stroudsburg|scores)\/(\?.*)?$/, async (r) => {
      const res = await r.fetch();
      r.fulfill({ response: res, body: (await res.text()).replace(/("sport":\{"id":"basketball".*?"ties":)false/, '$1true') });
    });
}

test('sports list: basketball is the one live sport and every school has its teams', () => {
  expect(sportsData.filter((s) => s.live).map((s) => s.id)).toEqual(['basketball']);
  for (const s of schoolData) {
    expect(Object.keys(s.teams.basketball), s.id).toEqual(['B', 'G']);
    expect(Object.keys(s.cls.basketball), s.id).toEqual(['B', 'G']);
  }
});

test('basketball: equal scores are treated as a typo and wait, not a tie', async ({ page }) => {
  await fakeData(page, { ties: false });
  await page.goto('/schools/stroudsburg/');
  await expect(page.locator('#seasonRec')).toHaveText('1-0 overall');
  await expect(page.locator('#ledger li')).toHaveCount(2);
  await expect(page.locator('#ledger li.t')).toHaveCount(0);
});

test('a sport that can tie shows W-L-T records and bolds neither team', async ({ page }) => {
  await fakeData(page, { ties: true });
  await page.goto('/schools/stroudsburg/');
  await expect(page.locator('#seasonRec')).toHaveText('1-0-1 overall');
  await expect(page.locator('#ledger li.t .rs em')).toHaveText('T');
  await expect(page.locator('#form .fg.t')).toHaveCount(1);

  await page.goto('/standings/');
  const row = page.locator('table.stand').first().locator('tr', { hasText: 'Stroudsburg' }).first();
  await expect(row.locator('td.ov')).toHaveText('1-0-1');

  await page.goto('/scores/?date=2026-12-03');
  const card = page.locator('#dayCards .gs').first();
  await expect(card.locator('header b')).toHaveText('Final');
  await expect(card.locator('.gr.w, .gr.l')).toHaveCount(0);
});
