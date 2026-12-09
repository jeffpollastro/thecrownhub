// Every sport the Hub could cover, in the order District XI lists them.
// Only sports with live: true appear on the site. Today that is basketball.
// How to add one: docs in crown_hub/01_Foundation_Nonprofit/big_tasks/Crown_Hub_Future/Crown_Hub_All_Sports_Roadmap.md
//
// id      short key: used in schools.js (teams.<id>, cls.<id>) and in future web addresses /schools/<slug>/<id>/
// name    shown on the site
// season  Fall, Winter or Spring. District XI files Fall under the year it starts (Fall 2026 = 2026)
//         and Winter and Spring under the year they end (Winter 2026-27 = 2027).
// dxi     District XI's exact sport name for each team it has: B = boys, G = girls.
//         A sport with one team (football, field hockey, baseball, softball) uses B or G only.
// label   optional team names when "Boys" and "Girls" would read wrong (e.g. football is just "Varsity")
// ties    true when a regular-season game can end tied (confirm with District XI rules when the sport goes live)
// live    true = shown on the site
module.exports = [
  // Fall
  { id: "football",      name: "Football",      season: "Fall",   dxi: { B: "Football" },                                    label: { B: "Varsity" }, ties: false, live: false },
  { id: "soccer",        name: "Soccer",        season: "Fall",   dxi: { B: "Soccer - Boys", G: "Soccer - Girls" },                                    ties: true,  live: false },
  { id: "field-hockey",  name: "Field Hockey",  season: "Fall",   dxi: { G: "Field Hockey" },                                label: { G: "Varsity" }, ties: true,  live: false },
  { id: "volleyball",    name: "Volleyball",    season: "Fall",   dxi: { G: "Volleyball - Girls" },                                                    ties: false, live: false },
  { id: "golf",          name: "Golf",          season: "Fall",   dxi: { B: "Golf - Boys" },                                                           ties: true,  live: false },
  { id: "girls-tennis",  name: "Tennis",        season: "Fall",   dxi: { G: "Tennis - Girls" },                                                        ties: false, live: false },
  // Winter
  { id: "basketball",    name: "Basketball",    season: "Winter", dxi: { B: "Basketball - Boys", G: "Basketball - Girls" },                            ties: false, live: true },
  { id: "wrestling",     name: "Wrestling",     season: "Winter", dxi: { B: "Wrestling - Boys", G: "Wrestling - Girls" },                              ties: true,  live: false },
  // Spring
  { id: "baseball",      name: "Baseball",      season: "Spring", dxi: { B: "Baseball" },                                    label: { B: "Varsity" }, ties: false, live: false },
  { id: "softball",      name: "Softball",      season: "Spring", dxi: { G: "Softball" },                                    label: { G: "Varsity" }, ties: false, live: false },
  { id: "lacrosse",      name: "Lacrosse",      season: "Spring", dxi: { B: "Lacrosse - Boys", G: "Lacrosse - Girls" },                                ties: false, live: false },
  { id: "boys-tennis",   name: "Tennis",        season: "Spring", dxi: { B: "Tennis - Boys" },                                                         ties: false, live: false },
  { id: "boys-volleyball", name: "Volleyball",  season: "Spring", dxi: { B: "Volleyball - Boys" },                                                     ties: false, live: false },
];
