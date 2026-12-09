// Site-wide settings. Change the season here each fall.
// The sport shown across the site is the first live one in sports.js (basketball today).
const sport = require("./sports.js").find((s) => s.live);

module.exports = {
  title: "The Crown Hub",
  tagline: "Pocono Scoreboard",
  description: `Scores, schedules, standings, rosters and news for every Monroe County high school varsity ${sport.name.toLowerCase()} team.`,
  url: "https://thecrownhub.org",

  // false until launch day: tells search engines not to index the preview. Flip to true when thecrownhub.org points here.
  launched: false,

  // Google Analytics 4 measurement ID (looks like "G-XXXXXXXXXX"). Visit counting only runs once launched is true
  // and this is filled in. Create it at analytics.google.com under the Crown Roots Google account.
  ga4: "G-Z2GZN2N8W3", // same property as the old Weblium site, so visit history continues

  season: "2026-2027",
  seasonLabel: "2026-27",

  donateUrl: "https://www.zeffy.com/en-US/donation-form/donate-to-pocono-youth-opportunity",
  contactUrl: "https://crownroots.org/contact.html",
  crownRootsUrl: "https://crownroots.org",

  // Public, read-only key (the same one the current site's widgets use). It can only read published tables.
  supabase: {
    url: "https://udhgtwuprewsmwylrlwf.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkaGd0d3VwcmV3c213eWxybHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTAzMzE5NzMsImV4cCI6MjA2NTkwNzk3M30.elB2RhFmIWrjIxw_aHy1Xv39c-7imv9o0UzzN-Ou5m0",
  },

  // Home scoreboard. style: "team" (school colors) or "classic" (plain brown).
  // labels: "place" (North, South, East...) or "team" (ES North Wolves...). Waiting on Jeff and Wayne's pick.
  board: { style: "team", labels: "place" },

  // Show each school's roster (names from the official roster sync).
  showRosters: true,

  // Outside schools in the Eastern Pennsylvania Conference (Lehigh and Northampton divisions),
  // spelled the way District XI spells them. A game against one of these counts as a conference game.
  // Check against epc18.org/standings if a record looks off.
  epcOutside: [
    "Allentown Central Catholic", "Bethlehem Catholic", "Dieruff", "Easton", "Emmaus", "Freedom",
    "Liberty", "Nazareth", "Northampton", "Parkland", "Whitehall", "William Allen",
  ],

  // Games against EPC teams that do NOT count toward the conference record
  // (holiday tournaments, showcases). One per line: "YYYY-MM-DD school-id Opponent Name"
  // Example: "2026-12-28 pmw Whitehall"
  nonConferenceGames: [],

  sponsors: [],
};
