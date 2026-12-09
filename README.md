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
