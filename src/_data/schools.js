// The seven Monroe County schools the Hub covers.
// Order matters: the six public schools alphabetically, then Notre Dame (private) set slightly apart.
//
// id      short key, also the logo file name in assets/logos/
// slug    the school page address: /schools/<slug>/
// teams   per sport (ids from sports.js): Supabase team ids for the boys (B) and girls (G) varsity teams.
//         A school with no team in a sport simply leaves that sport out.
// dx      how District XI writes this school's name in other teams' schedules
// cls     per sport: District XI class by gender (from the District XI power rating pages)
// epc     1 = Eastern Pennsylvania Conference, Monroe division
// bg, ac  deep school color for headers, and a light accent color
// pl      board label (place), sh short name, m mascot, name full name with mascot
module.exports = [
  { id: "esn", slug: "east-stroudsburg-north", full: "East Stroudsburg North", name: "East Stroudsburg North Timberwolves", mascot: "Timberwolves",
    pl: "North", sh: "ES North Wolves", m: "Wolves", ab: "ESN", cls: { basketball: { B: "5A", G: "5A" } }, epc: 1, bg: "#0f2741", ac: "#9cc2ee",
    teams: { basketball: { B: "df533216-2ae0-494d-95eb-f54c343fe01f", G: "2be8eac2-b108-4fc9-81a0-3502551c193c" } },
    dx: ["East Stroudsburg North", "ES North", "East Stroudsburg Area North"] },
  { id: "ess", slug: "east-stroudsburg-south", full: "East Stroudsburg South", name: "East Stroudsburg South Cavaliers", mascot: "Cavaliers",
    pl: "South", sh: "ES South Cavs", m: "Cavaliers", ab: "ESS", cls: { basketball: { B: "6A", G: "6A" } }, epc: 1, bg: "#36104c", ac: "#dcc0ee",
    teams: { basketball: { B: "48625c8f-315e-4f0f-94ad-7878e71632e4", G: "aef53321-c5b7-4e2e-9a40-02fdc02e3f8e" } },
    dx: ["East Stroudsburg South", "ES South", "East Stroudsburg Area South"] },
  { id: "pv", slug: "pleasant-valley", full: "Pleasant Valley", name: "Pleasant Valley Bears", mascot: "Bears",
    pl: "Pleasant Valley", sh: "PV Bears", m: "Bears", ab: "PV", cls: { basketball: { B: "5A", G: "5A" } }, epc: 1, bg: "#10254d", ac: "#b3c5ea",
    teams: { basketball: { B: "4792f2e7-f835-48b5-988f-5e423b0fb1c2", G: "006f89ab-e87a-40da-8cdb-b21be7732609" } },
    dx: ["Pleasant Valley"] },
  { id: "pme", slug: "pocono-mountain-east", full: "Pocono Mountain East", name: "Pocono Mountain East Cardinals", mascot: "Cardinals",
    pl: "East", sh: "PM East Cardinals", m: "Cardinals", ab: "PME", cls: { basketball: { B: "6A", G: "5A" } }, epc: 1, bg: "#6a0f15", ac: "#ffc9c3",
    teams: { basketball: { B: "e1d0f5f8-6fd4-4b9c-b552-6e82a142ba1f", G: "56775395-5432-43f2-a14e-d39f61b19179" } },
    dx: ["Pocono Mountain East", "PM East"] },
  { id: "pmw", slug: "pocono-mountain-west", full: "Pocono Mountain West", name: "Pocono Mountain West Panthers", mascot: "Panthers",
    pl: "West", sh: "PM West Panthers", m: "Panthers", ab: "PMW", cls: { basketball: { B: "6A", G: "6A" } }, epc: 1, bg: "#122a4f", ac: "#cfd5de",
    teams: { basketball: { B: "8934998f-21b3-4d83-82dd-e897be33dda1", G: "faa24270-baea-44c5-acc6-e19491ccf808" } },
    dx: ["Pocono Mountain West", "PM West"] },
  { id: "str", slug: "stroudsburg", full: "Stroudsburg", name: "Stroudsburg Mountaineers", mascot: "Mountaineers",
    pl: "Stroudsburg", sh: "Stroudsburg Mounties", m: "Mounties", ab: "STR", cls: { basketball: { B: "6A", G: "6A" } }, epc: 1, bg: "#3e0e12", ac: "#ecc8c8",
    teams: { basketball: { B: "acf36ae2-e549-4198-929d-d4b686bc8821", G: "e5a83ee9-6a66-42de-b18b-ccdf6df7b941" } },
    dx: ["Stroudsburg"] },
  { id: "nd", slug: "notre-dame", priv: 1, full: "Notre Dame (East Stroudsburg)", name: "Notre Dame (East Stroudsburg) Spartans", mascot: "Spartans",
    pl: "Notre Dame", sh: "ND Spartans", m: "Spartans", ab: "ND", cls: { basketball: { B: "1A", G: "1A" } }, epc: 0, bg: "#0f3822", ac: "#dcbc63",
    teams: { basketball: { B: "f6ca9c1c-884e-467b-a331-afcd006a8b96", G: "f1f24266-3112-4bd3-9fb0-8344cce2b4e4" } },
    dx: ["Notre Dame-East Stroudsburg", "Notre Dame East Stroudsburg", "Notre Dame (East Stroudsburg)", "Notre Dame-ES"] },
];
