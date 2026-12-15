/* The Crown Hub: live athletics data.
   Reads this season's schedules, scores and rosters from Supabase (public read-only key),
   then draws whatever the current page has room for: scoreboard, score cards, schedule,
   standings, school pages. Settings come from src/_data/site.js and schools.js via #ch-config. */
(() => {
"use strict";
const CFG = JSON.parse(document.getElementById("ch-config").textContent);
const BASE = CFG.base;
const PAGE = document.body.dataset.page;
// The sport this page shows (sports.js, first live one). Everything below reads it instead of assuming basketball.
const SPORT = CFG.sport;
const GS = Object.keys(SPORT.dxi); // the teams this sport has: ["B", "G"], or one of them
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- schools ---------- */
const SCH = CFG.schools;
const S = {};
const BY_TEAM = {};
const BY_NAME = {};
SCH.forEach((s) => {
  s.logo = BASE + "assets/logos/" + s.id + ".svg";
  s.url = BASE + "schools/" + s.slug + "/";
  S[s.id] = s;
  // team id -> [school, B or G, sport], for every sport a school has teams in
  Object.entries(s.teams).forEach(([sp, t]) => Object.entries(t).forEach(([g, tid]) => (BY_TEAM[tid] = [s.id, g, sp])));
  [s.full, s.name, ...s.dx].forEach((n) => (BY_NAME[norm(n)] = s.id));
});
function norm(n) { return String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
const EPC_OUT = new Set(CFG.epcOutside.map(norm));
const OPP_LOGO = {};
Object.entries(CFG.opponentLogos || {}).forEach(([n, slug]) => (OPP_LOGO[norm(n)] = BASE + "assets/logos/opponents/" + slug + ".svg"));
const NONCONF = new Set(CFG.nonConferenceGames.map((l) => { const [d, id, ...o] = l.trim().split(/\s+/); return d + "|" + id + "|" + norm(o.join(" ")); }));

// Outside opponents get their logo when we have one (src/_data/opponents.js), else a plain monogram; never a school page
function outside(name) {
  const id = "x:" + norm(name);
  if (!S[id]) {
    const clean = String(name).replace(/\s*\(.*?\)\s*/g, " ").trim();
    const words = clean.split(/[\s-]+/).filter((w) => /^[A-Z]/.test(w));
    const ab = words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join("") : clean.slice(0, 3).toUpperCase();
    S[id] = { id, out: 1, epc: EPC_OUT.has(norm(name)) ? 1 : 0, pl: clean, sh: clean, m: clean, full: clean, name: clean, ab, logo: OPP_LOGO[norm(clean)] };
  }
  return id;
}

/* ---------- dates ---------- */
const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const dt = (s) => new Date(s + "T12:00:00");
const fmt = (s, o) => dt(s).toLocaleDateString("en-US", o);
const fmtTime = (t) => { if (!t) return "TBA"; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; };
const gName = (g) => (SPORT.label && SPORT.label[g]) || (g === "B" ? "Boys" : "Girls");
const teamIds = () => Object.keys(BY_TEAM).filter((tid) => BY_TEAM[tid][2] === SPORT.id);

/* ---------- loading ---------- */
async function sb(path, params) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const u = new URL(CFG.supabase.url + "/rest/v1/" + path);
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u, { headers: { apikey: CFG.supabase.key, Authorization: "Bearer " + CFG.supabase.key, Range: `${from}-${from + 999}` } });
    if (!r.ok) throw new Error("Supabase " + r.status);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
// Keep a copy for two minutes so moving between pages is instant
async function cached(key, fn) {
  const k = "ch:" + key;
  try { const c = JSON.parse(sessionStorage.getItem(k)); if (c && Date.now() - c.t < 120000) return c.v; } catch (_) {}
  const v = await fn();
  try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch (_) {}
  return v;
}
// Any season can be loaded; school pages let visitors look back to 2019-20.
const loadRows = (season = CFG.season) => cached(season + ":" + SPORT.id + ":schedules", () => sb("schedules", {
  select: "team_id,gender,game_date,game_time,opponent,is_home,outcome,home_score,away_score",
  season: "eq." + season,
  team_id: "in.(" + teamIds().join(",") + ")",
  order: "game_date.asc,game_time.asc,team_id.asc", // a fixed order, so a game both schools entered the same way always merges the same way
}));
const loadRoster = (teamId, season = CFG.season) => cached(season + ":roster:" + teamId, () => sb("rosters", {
  select: "name,grade,jersey,position", team_id: "eq." + teamId, season: "eq." + season, order: "name.asc",
}));

// One row per team per game, so a game between two Monroe schools appears twice: merge those.
function toGames(rows) {
  const map = new Map();
  for (const r of rows) {
    const t = BY_TEAM[r.team_id];
    if (!t || !r.game_date) continue;
    const [id, g, sp] = t;
    if (sp !== SPORT.id) continue;
    const opp = BY_NAME[norm(r.opponent)] || outside(r.opponent || "TBA");
    const a = r.is_home ? opp : id, h = r.is_home ? id : opp;
    const both = !S[opp].out;
    const key = [r.game_date, g, ...(both ? [id, opp].sort() : [id, opp])].join("|");
    // A final needs both scores. Equal scores count only in sports that can end tied; elsewhere they are a typo, so wait.
    const has = r.home_score != null && r.away_score != null && (r.home_score !== r.away_score || SPORT.ties);
    const word = r.outcome && !/^[WLT]$/i.test(r.outcome) ? String(r.outcome) : null; // e.g. Postponed, Cancelled
    const x = {
      d: r.game_date, g, sp, a, h,
      as: has ? r.away_score : null, hs: has ? r.home_score : null,
      time: word || fmtTime(r.game_time),
      off: !!word && /pp|post|canc|susp/i.test(word),
      ex: NONCONF.has(r.game_date + "|" + id + "|" + norm(r.opponent)),
    };
    x.nr = !has && !x.off && x.d < TODAY;
    const prev = map.get(key);
    if (!prev || (prev.as === null && has)) map.set(key, prev ? { ...x, ex: x.ex || prev.ex } : x);
    else if (x.ex) prev.ex = true;
  }
  return [...map.values()].sort((p, q) => (p.d < q.d ? -1 : p.d > q.d ? 1 : 0));
}

/* ---------- shared helpers ---------- */
let G = [];
let my = null;
try { my = localStorage.getItem("crownMySchool"); } catch (_) {}
const final = (x) => x.as !== null;
const tied = (x) => final(x) && x.as === x.hs;
// "W-L", or "W-L-T" in sports that can tie
const rec = (w, l, t) => w + "-" + l + (SPORT.ties ? "-" + (t || 0) : "");
const isMine = (x) => my && (x.a === my || x.h === my);
const mineFirst = (arr) => arr.slice().sort((p, q) => (isMine(q) ? 1 : 0) - (isMine(p) ? 1 : 0));
const tc = (id) => S[id].bg || "#8a7a5f";
const seg = (key, val, opts) => opts.map(([k, l]) => `<button data-${key}="${k}" aria-pressed="${val === k}">${l}</button>`).join("");
const crest = (id, lg) => { const o = S[id]; return o.logo ? `<span class="crest img${lg ? " lg" : ""}" aria-hidden="true"><img src="${o.logo}" alt="" loading="lazy"></span>` : `<span class="crest${o.out ? " out" : ""}${lg ? " lg" : ""}" aria-hidden="true">${esc(o.ab)}</span>`; };
const tlogo = (id) => { const o = S[id]; return o.logo ? `<div class="tlogo img" aria-hidden="true"><img src="${o.logo}" alt=""></div>` : `<div class="tlogo out" aria-hidden="true">${esc(o.ab)}</div>`; };
const nameLink = (id, cls, label) => { const o = S[id], t = esc(label || o.sh); return o.out ? `<span class="${cls || ""}">${t}</span>` : `<a class="${cls || ""}" href="${o.url}">${t}</a>`; };
const kind = (x) => { const A = S[x.a], H = S[x.h]; if (x.ex || !A.epc || !H.epc) return "non"; return !A.out && !H.out ? "div" : "conf"; };
const kindName = { div: "Division", conf: "EPC", non: "Non-conference" };
const statusText = (x) => final(x) ? "Final" : x.off ? x.time : x.nr ? "Pending" : (x.d === TODAY ? "Tonight " + x.time : x.time);

function table(g) {
  const t = Object.fromEntries(SCH.map((s) => [s.id, { id: s.id, w: 0, l: 0, t: 0, pf: 0, pa: 0, dw: 0, dl: 0, dt: 0, cw: 0, cl: 0, ct: 0 }]));
  G.filter((x) => x.g === g && final(x)).forEach((x) => {
    const k = kind(x);
    [[x.a, x.as, x.hs], [x.h, x.hs, x.as]].forEach(([id, us, them]) => {
      const o = t[id]; if (!o) return;
      const r = us > them ? "w" : us < them ? "l" : "t";
      o[r]++; o.pf += us; o.pa += them;
      if (k === "div") o["d" + r]++;
      if (k !== "non") o["c" + r]++;
    });
  });
  const P = (w, l, d) => (w + l + d ? (w + d / 2) / (w + l + d) : 0); // a tie counts as half a win; no games yet ranks like .000
  const r = Object.values(t).map((o) => ({ ...o, gp: o.w + o.l + o.t, pct: P(o.w, o.l, o.t), dp: P(o.dw, o.dl, o.dt), cp: P(o.cw, o.cl, o.ct), df: o.pf - o.pa }));
  // EPC teams first, ranked the conference way: division, then conference, then overall. Notre Dame (not in the EPC) after.
  r.sort((a, b) => S[b.id].epc - S[a.id].epc || b.dp - a.dp || b.cp - a.cp || b.pct - a.pct || b.df - a.df || S[a.id].full.localeCompare(S[b.id].full));
  return r;
}
const sgn = (n) => (n > 0 ? "+" : "") + n;

/* ---------- my school picker ---------- */
function chips(el) {
  if (!$(el)) return;
  $(el).innerHTML = `<span class="lab">My school</span>` + SCH.map((s) => `<button class="pick${s.priv ? " priv" : ""}" data-my="${s.id}" aria-pressed="${my === s.id}" title="${esc(s.name)}">${crest(s.id)}<small>${esc(s.m)}</small></button>`).join("");
}
function setMy(id) {
  my = my === id ? null : id;
  try { my ? localStorage.setItem("crownMySchool", my) : localStorage.removeItem("crownMySchool"); } catch (_) {}
}

/* ---------- home scoreboard ---------- */
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
let bi = 0, playing = !RM, hover = false, BG = [];
const prev = {};
function boardGames() {
  const done = G.filter((x) => final(x) && x.d <= TODAY);
  const last = done.length ? done[done.length - 1].d : null;
  const up = G.find((x) => x.d >= TODAY && !final(x) && !x.off);
  const days = new Set([last, up && up.d].filter(Boolean));
  return mineFirst(G.filter((x) => days.has(x.d)));
}
function tiles(side, str, base) {
  return [...str].map((ch, i) => {
    const k = side + i + "/" + str.length, o = prev[k] ?? " "; prev[k] = ch;
    const leaves = o === ch ? `<span class="h lo leaf"><span>${ch}</span></span>` : `<span class="h up leaf a"><span>${o}</span></span><span class="h lo leaf b"><span>${ch}</span></span>`;
    return `<span class="ft" style="--d:${base + i * 70}ms"><span class="h up"><span>${ch}</span></span><span class="h lo"><span>${o === ch ? ch : o}</span></span>${leaves}</span>`;
  }).join("");
}
function renderBoard() {
  const board = $("board");
  if (!BG.length) {
    const next = G.find((x) => x.d >= TODAY);
    board.innerHTML = `<div class="bempty"><b>No games right now</b>${next ? `Next up: ${fmt(next.d, { weekday: "long", month: "long", day: "numeric" })}.` : "See you next season."}</div>`;
    $("rail").innerHTML = "";
    return;
  }
  if (bi >= BG.length) bi = 0;
  const x = BG[bi];
  const fin = final(x), aw = fin && x.as > x.hs, hw = fin && x.hs > x.as;
  const mid = fin ? "Final" : x.off ? x.time : x.nr ? "Pending" : x.time;
  const sc = (v) => (fin ? String(v).padStart(2, "0") : "--");
  const label = (id) => (CFG.board.labels === "place" ? S[id].pl : S[id].sh);
  const team = (id, v, win, side, home) => `<div class="team ${fin ? (win ? "w" : win === null ? "t" : "l") : "n"}" style="--ac:${S[id].ac || "#cdbd9f"}">${tlogo(id)}<div class="tname">${esc(label(id))}</div><div class="tside">${home ? "Home" : "Away"}</div><div class="flaps" aria-label="${fin ? v + " points" : "No score yet"}">${tiles(side, sc(v), side === "a" ? 0 : 140)}</div></div>`;
  const half = (id, cls, lose) => `<div class="bh ${cls}${lose ? " lose" : ""}" style="--tc:${S[id].bg || "#3a2c1c"}">${S[id].logo ? `<img src="${S[id].logo}" alt="">` : ""}</div>`;
  board.innerHTML = `<div class="bfx" aria-hidden="true">${half(x.a, "a", hw)}${half(x.h, "h", aw)}</div><div class="bmeta"><span>${gName(x.g)} varsity &middot; ${fmt(x.d, { weekday: "long", month: "long", day: "numeric" })}</span></div>
  <div class="bgrid">${team(x.a, x.as, tied(x) ? null : aw, "a")}<div class="mid"><b class="${fin ? "fin" : x.off ? "off" : ""}">${esc(mid)}</b><span>at</span></div>${team(x.h, x.hs, tied(x) ? null : hw, "h", 1)}</div>
  <div class="bctl"><button class="ctl" data-nav="-1" aria-label="Previous game">&larr;</button><button class="ctl" data-play="1" style="min-width:78px">${playing ? "Pause" : "Play"}</button><span class="ctl" style="display:grid;place-items:center;cursor:default;min-width:96px">${bi + 1} of ${BG.length}</span><button class="ctl" data-nav="1" aria-label="Next game">&rarr;</button></div>`;
  $("rail").innerHTML = BG.map((g, i) => { const f = final(g), w = f && g.as > g.hs, hw = f && g.hs > g.as; return `<button class="rg" data-gi="${i}" aria-pressed="${i === bi}"><i>${gName(g.g)} &middot; ${f ? "Final" : g.off ? esc(g.time) : g.nr ? "Pending" : fmt(g.d, { weekday: "short" }) + " " + g.time}</i><span class="rr${w ? " w" : ""}"><span>${esc(S[g.a].m)}</span><b>${f ? g.as : ""}</b></span><span class="rr${hw ? " w" : ""}"><span>${esc(S[g.h].m)}</span><b>${f ? g.hs : ""}</b></span></button>`; }).join("");
  const r = $("rail"), btn = r.children[bi];
  if (btn) r.scrollTo({ left: btn.offsetLeft - r.offsetLeft - 8, behavior: RM ? "auto" : "smooth" });
}
let homeG = GS[0];
function homeTable() {
  let n = 0;
  const row = (o) => { const e = S[o.id].epc; return `<tr class="${o.id === my ? "my" : ""}"><td class="t"><span class="tn"><span class="rk">${e ? ++n : ""}</span>${crest(o.id)}<a href="${S[o.id].url}">${esc(S[o.id].full)}</a></span></td><td>${e ? rec(o.dw, o.dl, o.dt) : "&ndash;"}</td><td class="ov">${rec(o.w, o.l, o.t)}</td></tr>`; };
  const rows = table(homeG);
  $("segHome").innerHTML = seg("hg", homeG, GS.map((g) => [g, gName(g)]));
  $("homeTable").innerHTML = `<table class="stand"><thead><tr><th>Team</th><th class="grp">Div</th><th class="grp">Overall</th></tr></thead><tbody>${rows.filter((o) => S[o.id].epc).map(row).join("")}<tr class="sep"><td colspan="3">Private school &middot; not in the EPC</td></tr>${rows.filter((o) => !S[o.id].epc).map(row).join("")}</tbody></table>`;
}
function homeView() {
  chips("mineHome");
  BG = boardGames();
  renderBoard();
  homeTable();
}
setInterval(() => { if (PAGE === "home" && BG.length > 1 && playing && !hover && !document.hidden) { bi = (bi + 1) % BG.length; renderBoard(); } }, 6500);

/* ---------- scores ---------- */
let gFilter = "all", day = null;
function card(x) {
  const f = final(x);
  const row = (id, sc, other, home) => `<div class="gr${f ? (sc > other ? " w" : sc < other ? " l" : "") : ""}">${crest(id)}<span class="who">${nameLink(id, "nm")}<i>${home ? "Home" : "Away"}</i></span><b>${f ? sc : ""}</b></div>`;
  return `<article class="gs${isMine(x) ? " my" : ""}${x.off ? " off" : ""}" style="--ca:${tc(x.a)};--ch:${tc(x.h)}"><header><span>${gName(x.g)} &middot; ${kindName[kind(x)]}</span><b class="${f ? "fin" : ""}">${esc(statusText(x))}</b></header>${row(x.a, x.as, x.hs)}${row(x.h, x.hs, x.as, 1)}${x.nr ? '<p class="nr">Not yet reported to District XI</p>' : ""}</article>`;
}
function scoresView() {
  const ds = [...new Set(G.map((x) => x.d))];
  if (!day) {
    const q = new URLSearchParams(location.search).get("date");
    const past = ds.filter((d) => d <= TODAY);
    day = ds.includes(q) ? q : ds.includes(TODAY) ? TODAY : past.length ? past[past.length - 1] : ds[0];
  }
  $("dates").innerHTML = ds.map((d) => `<button class="date has" data-day="${d}" aria-pressed="${d === day}"><span>${d === TODAY ? "Today" : fmt(d, { weekday: "short" })}</span><b>${fmt(d, { day: "numeric" })}</b><span>${fmt(d, { month: "short" })}</span></button>`).join("");
  $("segScores").innerHTML = seg("g", gFilter, [["all", "All"], ...GS.map((g) => [g, gName(g)])]);
  chips("mineScores");
  const list = mineFirst(G.filter((x) => x.d === day && (gFilter === "all" || x.g === gFilter)));
  $("dayCards").innerHTML = list.length ? list.map(card).join("") : `<div class="empty">No games on ${day ? fmt(day, { weekday: "long", month: "long", day: "numeric" }) : "this date"}.</div>`;
  const sel = $("dates").querySelector('[aria-pressed="true"]');
  if (sel) $("dates").scrollLeft = sel.offsetLeft - $("dates").offsetLeft - 80;
}

/* ---------- schedules ---------- */
let schedG = "all", schedS = "all";
function schedulesView() {
  if (schedS === "all") { const q = new URLSearchParams(location.search).get("school"); const s = SCH.find((s) => s.slug === q || s.id === q); if (s) { schedS = s.id; $("schedSchool").value = s.id; } }
  $("segSched").innerHTML = seg("schg", schedG, [["all", "All"], ...GS.map((g) => [g, gName(g)])]);
  const list = G.filter((x) => (schedG === "all" || x.g === schedG) && (schedS === "all" || x.a === schedS || x.h === schedS));
  const days = [...new Set(list.map((x) => x.d))];
  const anchor = days.find((d) => d >= TODAY);
  $("schedList").innerHTML = days.map((d) => `<section class="sday${d === TODAY ? " today" : ""}"${d === anchor ? ' id="today"' : ""}><h3 class="sdate"><i>${fmt(d, { weekday: "short" })}</i><b>${fmt(d, { day: "numeric" })}</b><i>${fmt(d, { month: "short" })}</i></h3><ul class="slist">${list.filter((x) => x.d === d).map((x) => { const f = final(x); return `<li><span class="gk2"><span>${gName(x.g)}</span><span>${kindName[kind(x)]}</span></span><span class="tm${f && x.as < x.hs ? " l" : ""}">${crest(x.a)}<b>${nameLink(x.a)}</b>${f ? `<em>${x.as}</em>` : ""}</span><span class="at">at</span><span class="tm${f && x.hs < x.as ? " l" : ""}">${crest(x.h)}<b>${nameLink(x.h)}</b>${f ? `<em>${x.hs}</em>` : ""}</span><span class="sst">${esc(f ? "Final" : x.nr ? "Pending" : x.time)}</span></li>`; }).join("")}</ul></section>`).join("") || '<div class="empty">No games match.</div>';
  $("jumpToday").hidden = !anchor || anchor === days[0];
}

/* ---------- standings ---------- */
function fullTable(g) {
  const rows = table(g); let n = 0;
  const row = (o) => { const e = S[o.id].epc, d = (v) => (e ? v : "&ndash;"); return `<tr class="${o.id === my ? "my" : ""}"><td class="t"><span class="tn"><span class="rk">${e ? ++n : ""}</span>${crest(o.id)}<span><a href="${S[o.id].url}">${esc(S[o.id].full)}</a><i class="cls">District XI ${S[o.id].cls[SPORT.id][g]}</i></span></span></td><td class="g1">${d(rec(o.dw, o.dl, o.dt))}</td><td class="g1">${d(rec(o.cw, o.cl, o.ct))}</td><td class="g1 ov">${rec(o.w, o.l, o.t)}</td><td class="opt g1">${sgn(o.df)}</td></tr>`; };
  return `<h3>${SPORT.label && SPORT.label[g] ? gName(g) : gName(g) + " varsity"}</h3><table class="stand"><thead><tr><th>Team</th><th class="grp g1">Div</th><th class="grp g1">Conf</th><th class="grp g1">Overall</th><th class="opt g1">Diff</th></tr></thead><tbody>${rows.filter((o) => S[o.id].epc).map(row).join("")}<tr class="sep"><td colspan="5">Private school &middot; not in the EPC</td></tr>${rows.filter((o) => !S[o.id].epc).map(row).join("")}</tbody></table>`;
}
function standingsView() { $("tables").innerHTML = GS.map((g) => `<div class="tw">${fullTable(g)}</div>`).join(""); }

/* ---------- schools list ---------- */
function schoolsView() {
  const T = Object.fromEntries(GS.map((g) => [g, table(g)]));
  document.querySelectorAll("[data-rec]").forEach((el) => { const [id, g] = el.dataset.rec.split("-"); const o = T[g].find((r) => r.id === id); if (o) el.textContent = rec(o.w, o.l, o.t); });
}

/* ---------- one school ---------- */
// Team and season live in the address (?team=girls&season=2024-2025) so a shared link opens the same view
const FIRST_SEASON = 2019; // the database goes back to 2019-20
const Q = new URLSearchParams(location.search);
let schoolG = Q.get("team") === "girls" && GS.includes("G") ? "G" : GS[0];
const SEASONS = (() => { const last = Number(CFG.season.slice(0, 4)), out = []; for (let y = last; y >= FIRST_SEASON; y--) out.push(y + "-" + (y + 1)); return out; })();
let season = PAGE === "school" && SEASONS.includes(Q.get("season")) ? Q.get("season") : CFG.season;
const seasonLabel = (se) => se.slice(0, 5) + se.slice(7);
const isPast = () => season !== CFG.season;
function setAddress() {
  const u = new URL(location.href);
  schoolG === "G" ? u.searchParams.set("team", "girls") : u.searchParams.delete("team");
  isPast() ? u.searchParams.set("season", season) : u.searchParams.delete("season");
  history.replaceState(null, "", u);
}
async function changeSeason(se) {
  season = se;
  setAddress();
  $("ledger").innerHTML = '<li class="loading">Loading the ' + seasonLabel(se) + ' schedule&hellip;</li>';
  try { G = toGames(await loadRows(se)); render(); }
  catch (e) { $("ledger").innerHTML = '<li class="loading err">That season could not load. Try again in a minute.</li>'; }
}
function schoolView() {
  const id = document.body.dataset.school, s = S[id];
  const sel = $("shSeason");
  if (sel && !sel.options.length) {
    sel.innerHTML = SEASONS.map((se) => `<option value="${se}">${seasonLabel(se)} season${se === CFG.season ? " (now)" : ""}</option>`).join("");
    sel.addEventListener("change", (e) => changeSeason(e.target.value));
  }
  if (sel) sel.value = season;
  const T = table(schoolG), me = T.find((o) => o.id === id), rk = T.filter((o) => S[o.id].epc).findIndex((o) => o.id === id) + 1;
  const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  const stat = (l, v, sm) => `<div class="hs"><span>${l}</span><b>${v}</b>${sm ? `<small>${sm}</small>` : ""}</div>`;
  document.querySelectorAll("[data-sg]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sg === schoolG));
  $("shCls").textContent = s.cls[SPORT.id][schoolG];
  $("shStats").innerHTML = (s.epc ? stat("Division", rec(me.dw, me.dl, me.dt), me.dw + me.dl + me.dt ? ord(rk) + " in Monroe" : "") + stat("Conference", rec(me.cw, me.cl, me.ct)) : "") + stat("Overall", rec(me.w, me.l, me.t), me.gp ? sgn(me.df) + " diff" : "");
  const btn = $("myBtn"); btn.setAttribute("aria-pressed", my === id); btn.innerHTML = my === id ? "&#9733; My school" : "&#9734; Make this my school";
  const gs = G.filter((x) => x.g === schoolG && (x.a === id || x.h === id));
  $("seasonH").textContent = (isPast() ? seasonLabel(season) + " " + gName(schoolG).toLowerCase() : gName(schoolG)) + " season";
  $("rosterH") && ($("rosterH").textContent = isPast() ? seasonLabel(season) + " roster" : "Roster");
  $("seasonRec").textContent = rec(me.w, me.l, me.t) + " overall";
  $("form").innerHTML = gs.map((x) => { const home = x.h === id, us = home ? x.hs : x.as, them = home ? x.as : x.hs; const c = final(x) ? (us > them ? "w" : us < them ? "l" : "t") : x.off ? "x" : "u"; return `<span class="fg ${c}">${{ w: "W", l: "L", t: "T", x: "&times;" }[c] || ""}</span>`; }).join("");
  $("ledger").innerHTML = gs.map((x) => {
    const home = x.h === id, opp = home ? x.a : x.h, us = home ? x.hs : x.as, them = home ? x.as : x.hs, f = final(x), r = f ? (us > them ? "w" : us < them ? "l" : "t") : "";
    return `<li class="${f ? r : x.off ? "x" : "u"}"><span class="dt"><i>${fmt(x.d, { month: "short" })}</i><b>${fmt(x.d, { day: "numeric" })}</b></span>${crest(opp)}<span class="op"><b>${home ? "vs" : "at"} ${nameLink(opp)}</b><i>${kindName[kind(x)]} &middot; ${fmt(x.d, { weekday: "long" })}</i></span><span class="rs">${f ? `<em>${r.toUpperCase()}</em><b>${us}-${them}</b>` : `<b class="t">${esc(x.nr ? (isPast() ? "No result" : "Pending") : x.time)}</b>`}</span></li>`;
  }).join("") || '<li class="loading">No games scheduled yet.</li>';
  if ($("roster")) showRoster(s.teams[SPORT.id][schoolG], season);
}
const rosterCache = {};
async function showRoster(teamId, se) {
  const el = $("roster"), k = se + teamId;
  try {
    const rows = rosterCache[k] || (rosterCache[k] = await loadRoster(teamId, se));
    if (se !== season || teamId !== S[document.body.dataset.school].teams[SPORT.id][schoolG]) return; // the visitor already switched
    const num = (r) => (r.jersey == null || r.jersey === "" ? 999 : Number(r.jersey));
    const list = rows.slice().sort((a, b) => num(a) - num(b) || a.name.localeCompare(b.name));
    $("rosterCount").textContent = list.length ? list.length + " players" : "";
    const nums = list.some((r) => r.jersey != null && r.jersey !== "");
    el.className = nums ? "jerseys" : "rlist"; // jersey tiles when numbers are posted, a plain list when they aren't
    el.innerHTML = list.map((r) => `<li>${nums ? `<b>${esc(r.jersey ?? "")}</b>` : ""}<span class="nm">${esc(r.name)}</span><i>${[r.position, r.grade].filter(Boolean).map(esc).join(" &middot; ")}</i></li>`).join("") || '<li class="loading">Roster not posted yet.</li>';
  } catch (e) { el.innerHTML = '<li class="loading">Roster could not load. Try again in a minute.</li>'; }
}

/* ---------- news filter (no data needed) ---------- */
function newsFilter(f) {
  let shown = 0;
  document.querySelectorAll(".stories .sc").forEach((c, i) => { const on = f === "All" || c.dataset.kind === f; c.hidden = !on; if (on) shown++; c.classList.toggle("feat", f === "All" && i === 0); });
  $("newsEmpty").hidden = shown > 0;
  document.querySelectorAll("[data-nf]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.nf === f));
}

/* ---------- wiring ---------- */
const VIEWS = { home: homeView, scores: scoresView, schedules: schedulesView, standings: standingsView, schools: schoolsView, school: schoolView };
const render = () => { if (VIEWS[PAGE]) VIEWS[PAGE](); };

async function share(btn) {
  const t = $("toast"), url = location.href;
  try {
    if (navigator.share) { await navigator.share({ title: document.title, url }); return; }
    await navigator.clipboard.writeText(url);
    if (t) t.textContent = "Link copied";
  } catch (_) { if (t && !navigator.share) t.textContent = "Copy the address bar to share"; }
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.share) { share(b); return; }
  if (d.nf) { newsFilter(d.nf); return; }
  if (d.nav) { bi = (bi + Number(d.nav) + BG.length) % BG.length; playing = false; renderBoard(); return; }
  if (d.gi) { bi = Number(d.gi); playing = false; renderBoard(); return; }
  if (d.play) { playing = !playing; renderBoard(); return; }
  if (d.my) { setMy(d.my); bi = 0; }
  if (d.day) day = d.day;
  if (d.g) gFilter = d.g;
  if (d.hg) { homeG = d.hg; homeTable(); return; }
  if (d.schg) schedG = d.schg;
  if (d.sg) { schoolG = d.sg; setAddress(); }
  if (Object.keys(d).length) render();
});
if ($("schedSchool")) $("schedSchool").addEventListener("change", (e) => { schedS = e.target.value; render(); });
if ($("board")) {
  $("board").addEventListener("pointerenter", () => (hover = true));
  $("board").addEventListener("pointerleave", () => (hover = false));
  $("board").addEventListener("keydown", (e) => { if (BG.length && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { bi = (bi + (e.key === "ArrowRight" ? 1 : BG.length - 1)) % BG.length; playing = false; renderBoard(); } });
}

async function start() {
  if (!VIEWS[PAGE]) return;
  try {
    G = toGames(await loadRows(PAGE === "school" ? season : CFG.season));
    render();
  } catch (e) {
    console.error(e);
    document.querySelectorAll(".loading").forEach((el) => { el.classList.add("err"); el.textContent = "Scores could not load right now. Refresh the page to try again."; });
  }
}
start();
// Keep scores fresh on game nights
setInterval(() => { if (!document.hidden && VIEWS[PAGE] && !(PAGE === "school" && isPast())) { try { sessionStorage.removeItem("ch:" + CFG.season + ":schedules"); } catch (_) {} start(); } }, 180000);
})();
