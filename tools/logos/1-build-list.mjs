// Step 1: build the opponent school list and cross-check mascots against Wikipedia.
// Reads logo-work/sportzwire-lists.json (school names only) and the schedule database.
// Writes logo-work/schools.json and logo-work/schools.csv for review. Run: node tools/logos/1-build-list.mjs
import fs from "node:fs";
const W = "logo-work";
const UA = { "User-Agent": "CrownHubSchoolList/1.0 (community scoreboard)" };
const COLLEGE = /college|university|penn state|commonwealth university|penn college/i;
const DISTRICT = { d11: "XI", d2: "II", d4: "IV" };
const sw = JSON.parse(fs.readFileSync(`${W}/sportzwire-lists.json`, "utf8"));

// School name without a trailing mascot ("Abington Heights Comets" -> "Abington Heights")
const MASCOT_WORDS = /\s+(Comets|Bulldogs|Chargers|Warriors|Bucks|Trojans|Hawkeyes|Cougars|Crusaders|Royals|Hornets|Lions|Black Knights|Chiefs|Spartans|Meteors|Blue Devils|Patriots|Vikings|Knights|Cavaliers|Sabers|Tigers|Buckhorns|Invaders|Wildcats|Wolfpack|Indians|Ironmen|Green Dragons|Eagles|Red Raiders|Lancers|Black Panthers|Red Tornadoes|Mounties|Panthers|Rangers|Redskins|Seals|Braves|Golden Knights|Phoenix|Griffins|Defenders|Millionaires|Rams|Mountaineers|Quakers)$/;
const key = (n) => n.toLowerCase().replace(/\(.*?\)/g, "").replace(/\b(area|high school|school|township|regional|academy|charter)\b/g, "").replace(/[^a-z]/g, "");

const list = new Map();
for (const [d, items] of Object.entries(sw)) for (const [slug, raw] of items) {
  if (COLLEGE.test(raw)) continue;
  const m = raw.match(MASCOT_WORDS);
  const name = m ? raw.slice(0, m.index) : raw;
  list.set(key(name), { name, district: DISTRICT[d], sportzwire_mascot: m ? m[1] : (raw.match(/Crusaders$/) ? "Crusaders" : ""), played: 0 });
}

// Opponents our seven schools have actually played (all seasons in the database)
const html = fs.readFileSync("_site/index.html", "utf8");
const cfg = JSON.parse(html.match(/<script[^>]*id="ch-config"[^>]*>([\s\S]*?)<\/script>/)[1]);
const { url, key: anonKey } = cfg.supabase;
const HOME = new Set(cfg.schools ? Object.values(cfg.schools).flatMap((s) => [s.full, s.pl, ...(s.dx || [])]).filter(Boolean).map(key) : []);
let rows = [];
for (let off = 0; ; off += 1000) {
  const r = await fetch(`${url}/rest/v1/schedules?select=opponent&order=game_date,team_id&offset=${off}&limit=1000`, { headers: { apikey: anonKey, Authorization: "Bearer " + anonKey } });
  const page = await r.json(); if (!Array.isArray(page)) { console.log(page); break; }
  rows = rows.concat(page); if (page.length < 1000) break;
}
const ALIAS = { freedom: "bethlehemfreedom", liberty: "bethlehemliberty", easton: "easton", bangor: "bangor", eaststroudsburgnorth: "eaststroudsburgnorth", notredameofgreenpond: "notredamegreenpond", notredamegreenpond: "notredamegreenpond", delawarevalleypa: "delawarevalley", lehighchristian: "lehighchristian", lincolnleadership: "lincolnleadership", executiveeducation: "executiveeducation" };
for (const r of rows) {
  const o = (r.opponent || "").trim(); if (!o || o === "TBA") continue;
  let k = key(o); k = ALIAS[k] || k;
  if (HOME.has(k) || /eaststroudsburg|pleasantvalley|poconomountain|^stroudsburg$|notredameeaststroudsburg/.test(k)) continue;
  const hit = list.get(k) || [...list.entries()].find(([lk]) => lk.startsWith(k) || k.startsWith(lk))?.[1];
  if (hit) hit.played++; else list.set(k, { name: o, district: "outside", sportzwire_mascot: "", played: 1 });
}

// Wikipedia cross-check: mascot / team name, website, colors, logo file
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CACHE = fs.existsSync(`${W}/wiki-cache.json`) ? JSON.parse(fs.readFileSync(`${W}/wiki-cache.json`, "utf8")) : {};
async function getJSON(u) {
  for (let i = 0; i < 5; i++) {
    await sleep(1500);
    const r = await fetch(u, { headers: UA }); const txt = await r.text();
    if (txt.startsWith("{")) return JSON.parse(txt);
    await sleep(20000 * (i + 1)); // rate limited: back off
  }
  throw new Error("wikipedia unavailable");
}
async function wiki(name) {
  if (CACHE[name]) return CACHE[name];
  const res = await wikiFetch(name); if (res.wiki_title !== undefined) { CACHE[name] = res; fs.writeFileSync(`${W}/wiki-cache.json`, JSON.stringify(CACHE)); }
  return res;
}
async function wikiFetch(name) {
  const q = `${name.replace(/\(.*?\)/, "")} high school ${/\(NY\)/.test(name) ? "New York" : /Belvidere/.test(name) ? "New Jersey" : "Pennsylvania"}`;
  const s = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=6&srsearch=${encodeURIComponent(q)}`);
  const hits = (s.query?.search || []).map((x) => x.title);
  const first = name.replace(/\(.*?\)/, "").trim().split(/[\s-]/)[0].toLowerCase();
  const title = hits.find((h) => /high school|academy|seminary|prep|school$/i.test(h) && h.toLowerCase().includes(first)) || hits.find((h) => /high school/i.test(h)) || "";
  if (!title) return { wiki_title: "" };
  const p = await getJSON(`https://en.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&section=0&page=${encodeURIComponent(title)}`);
  const t = p.parse?.wikitext?.["*"] || "";
  const f = (k) => (t.match(new RegExp(`\\|\\s*(?:${k})\\s*=\\s*([^\\n]*)`, "i")) || [])[1]?.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/<ref[\s\S]*?(<\/ref>|\/>)|<br\s*\/?>|\{\{[^}]*\}\}|'''?/g, " ").replace(/\s+/g, " ").trim() || "";
  const site = (t.match(/\|\s*(?:website|url)\s*=\s*[^\n]*?(https?:\/\/[^\s|}\]]+)/i) || [])[1] || "";
  return { wiki_title: title, wiki_mascot: f("mascot"), wiki_team: f("team_name|nickname|athletics_nickname"), wiki_colors: f("colors|colours|color"), website: site, wiki_logo: f("logo|image") };
}
const out = [];
for (const s of [...list.values()].sort((a, b) => b.played - a.played || a.name.localeCompare(b.name))) {
  let w = {}; try { w = await wiki(s.name); } catch (e) { w = { error: e.message }; }
  const words = `${w.wiki_mascot} ${w.wiki_team}`.toLowerCase();
  const check = !s.sportzwire_mascot ? "no SportzWire mascot" : !words.trim() ? "no Wikipedia mascot" : words.includes(s.sportzwire_mascot.toLowerCase().replace(/s$/, "")) ? "match" : "MISMATCH";
  out.push({ ...s, ...w, check });
  process.stdout.write(".");
}
fs.writeFileSync(`${W}/schools.json`, JSON.stringify(out, null, 1));
const cols = ["name", "district", "played", "sportzwire_mascot", "wiki_mascot", "wiki_team", "check", "wiki_colors", "website", "wiki_title"];
fs.writeFileSync(`${W}/schools.csv`, [cols.join(","), ...out.map((r) => cols.map((c) => `"${String(r[c] ?? "").replace(/"/g, "'")}"`).join(","))].join("\n"));
console.log(`\n${out.length} schools, ${out.filter((r) => r.played).length} played, ${out.filter((r) => r.check === "MISMATCH").length} mascot mismatches`);
