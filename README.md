# The Crown Hub: Pocono Scoreboard

Scores, schedules, standings, rosters and news for the seven Monroe County high schools' varsity basketball teams. A free community service of [Crown Roots Foundation](https://crownroots.org).

## How it works

- **Scores, schedules, standings, rosters** load live in the visitor's browser from the Crown Hub Supabase database (public read-only key), which the schedule sync fills from District XI.
- **News stories** are Markdown files in `src/news/`, written in [Pages CMS](https://app.pagescms.org). See `docs/HOWTO_Write_News_Posts.md`.
- **Eleventy** builds the pages. GitHub Actions rebuilds and publishes to GitHub Pages on every change, including every story saved in the editor.

## Where things live

| To change | Edit |
|---|---|
| Season, Donate link, scoreboard style, EPC member list, sponsors | `src/_data/site.js` |
| School names, colors, classes, team ids | `src/_data/schools.js` |
| Which sports exist, and which are shown | `src/_data/sports.js` |
| Old Weblium links that forward to new pages | `src/_data/redirects.js` |
| Page layouts | `src/*.njk`, `src/_includes/` |
| Look and feel | `src/assets/css/site.css` |
| Live data and scoreboard | `src/assets/js/athletics.js` |
| School logos | `src/assets/logos/` |

## Run it locally

```
npm install
npm start        # http://localhost:8091, drafts visible
npm test         # page checks at laptop and phone sizes
```

## Each fall

1. Change `season` and `seasonLabel` in `src/_data/site.js`.
2. Check each school's District XI class in `src/_data/schools.js`.
3. Check the EPC member list in `src/_data/site.js` against epc18.org.

## Adding a sport

The site treats sport as data. Basketball is the only sport with `live: true` today, and everything else on the site reads from that.

1. In `src/_data/sports.js`, check the sport's entry: its District XI name, its team labels, and whether games can end tied.
2. In `src/_data/schools.js`, add the sport's team ids and District XI classes to each school that fields a team, for example `teams.wrestling: { B: "...", G: "..." }`.
3. Fill the database with the sync. The scripts in `crown_hub/05_Technology_Tools/schedule-sync/` need the sport added first.
4. Set `live: true`, run `npm test`, and check the preview.

**Web addresses.** Each school's page stays at `/schools/<slug>/` for good, because shared links and QR codes point there. Once a second sport is live, team pages go under it at `/schools/<slug>/<sport>/`, and the school page becomes the doorway to them.

The full plan, the phases and the open decisions are in `crown_hub/01_Foundation_Nonprofit/big_tasks/Crown_Hub_Future/Crown_Hub_All_Sports_Roadmap.md` (in the ai_tool repo, not this one).
