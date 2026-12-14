"use strict";
/* p5assets frontend – vanilla JS, no build step */

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const clean = kids => kids.flat(Infinity).filter(k => k != null && k !== false);

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of clean(kids)) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
const fill = (el, ...kids) => { el.replaceChildren(...clean(kids)); return el; };

/* ---------------------------------------------------------------- i18n --- */
// German is the source language of the texts in this file; English comes from window.P5_EN (app/i18n/en.json, served as /i18n.js).
// T(key, a, b) fills the placeholders {0}, {1} …; TP(n, keyOne, keyMany, …) picks by number ({0} = n).
let LANG = (() => { try { return localStorage.getItem("p5lang") === "de" ? "de" : "en"; } catch { return "en"; } })();
let LOCALE = LANG === "de" ? "de-DE" : "en-GB";
const T = (key, ...args) => {
  const s = LANG === "en" && window.P5_EN && key in window.P5_EN ? window.P5_EN[key] : key;
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (args[+i] ?? m)) : s;
};
const TP = (n, one, many, ...rest) => T(n === 1 ? one : many, n, ...rest);
/** Terminal-style language switch: `$ EN/de_` (the active language is lit). */
function langSwitch() {
  const opt = code => h("b", { class: code === LANG ? "on" : "" }, code.toUpperCase());
  return h("button", { class: "langsw", type: "button", title: "Language / Sprache", "aria-label": "Language / Sprache", onclick: () => setLang(LANG === "en" ? "de" : "en") },
    h("span", { class: "pr", "aria-hidden": "true" }, "$"), opt("en"), h("span", { class: "sep", "aria-hidden": "true" }, "/"), opt("de"), h("u", { "aria-hidden": "true" }, "_"));
}
/** Language switch without reloading: the visible letters scramble like a split-flap board / Matrix decode, the page is rebuilt in the new language in between. */
function staticTexts() {
  document.documentElement.lang = LANG;
  const dv = $("#dropveil");
  if (dv) { dv.querySelector("b").textContent = T("Hier ablegen"); dv.querySelector("span").textContent = T("Bilder, Ordner oder ZIP – p5assets benennt alles Kometa-konform um"); }
}
staticTexts();
function applyLang(l) {
  LANG = l; LOCALE = l === "de" ? "de-DE" : "en-GB";
  staticTexts();
  S.cards = null;                                   // cards were built with the old texts
  const y = window.scrollY;
  app.style.minHeight = document.documentElement.scrollHeight + "px";        // the page keeps its height while it is rebuilt, so the scroll position stays
  setTimeout(() => { app.style.minHeight = ""; }, 50);
  if (S.view === "dash") { dashboard({ keep: true }); window.scrollTo(0, y); }
  else if (S.view === "wiz") drawWiz();
  else if (S.view === "login") { S.view = ""; showLogin(); }
  else if (S.view === "logs") logsPage();
  else location.reload();
  api("/status").then(r => { S.st.summary = r; if (S.view === "dash") updateHero(); }).catch(() => {});      // scan messages come from the server in the new language
}
const GLITCH = "01ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&*+<>=/|";      // all the same width in a monospace font: the layout does not jump
/** Text nodes that are on screen right now (hidden or far away ones need no effect). */
function visibleTextNodes() {
  const out = [], vw = innerWidth, vh = innerHeight, r = document.createRange();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => {
    const p = n.parentElement;
    if (!p || /^(SCRIPT|STYLE|CANVAS|TEXTAREA|SELECT|OPTION)$/.test(p.tagName) || p.closest("svg, #toasts")) return NodeFilter.FILTER_REJECT;
    return /\S/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
  } });
  while (w.nextNode()) {
    const n = w.currentNode; r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (b.width && b.bottom > 0 && b.top < vh && b.right > 0 && b.left < vw) out.push({ node: n, text: n.nodeValue, wave: Math.min(1, b.left / vw) * 0.3 + Math.min(1, Math.max(0, b.top) / vh) * 0.25 });
  }
  return out;
}
/** Runs the letter effect: dir "out" = the old text turns into noise, "in" = noise resolves into the (new) text, as a wave across the screen. */
function glitch(items, dir, ms) {
  const eased = p => p * p * (3 - 2 * p);
  const st = items.map(it => ({ ...it, t: Array.from(it.text, (_, i) => it.wave + Math.random() * 0.18 + (i / Math.max(1, it.text.length)) * 0.12), g: [], last: it.node.nodeValue, dead: false }));
  return new Promise(resolve => {
    const t0 = performance.now(); let frame = 0;
    (function step(now) {
      const p = Math.min(1, (now - t0) / ms), e = eased(p);
      if (frame++ % 2 === 0) for (const it of st) it.g = Array.from(it.text, () => GLITCH[Math.floor(Math.random() * GLITCH.length)]);
      for (const it of st) {
        if (it.dead) continue;
        if (it.node.nodeValue !== it.last || !it.node.isConnected) { it.dead = true; continue; }     // the page changed this text meanwhile: leave it alone
        let txt = "";
        for (let i = 0; i < it.text.length; i++) {
          const ch = it.text[i];
          if (/\s/.test(ch)) { txt += ch; continue; }
          const done = e * 1.25 >= it.t[i] + 0.1;
          txt += (dir === "out" ? !done : done) ? ch : it.g[i];
        }
        if (it.node.nodeValue !== txt) it.node.nodeValue = txt;
        it.last = txt;
      }
      if (p < 1) requestAnimationFrame(step);
      else { if (dir === "in") for (const it of st) if (!it.dead && it.node.nodeValue === it.last) it.node.nodeValue = it.text; resolve(); }
    })(t0);
  });
}
let glitchBusy = false;
/** Runs fn (which rebuilds part of the page) between the two halves of the letter effect: the old text scrambles, the new text decodes. */
async function matrixSwap(fn, outMs = 320, inMs = 560) {
  if (reduced() || !document.body.animate || glitchBusy) { await fn(); return; }
  glitchBusy = true;
  try {
    document.body.classList.add("glitching");
    const old = visibleTextNodes();
    await glitch(old, "out", outMs);
    const noise = old.map(it => it.node.nodeValue);
    await fn();                                           // rebuilds the page (synchronously where possible)
    old.forEach((it, i) => { if (it.node.isConnected && it.node.nodeValue === noise[i]) it.node.nodeValue = it.text; });     // text fn did not touch (e.g. the list behind a window) must not stay scrambled
    const fresh = visibleTextNodes();
    for (const it of fresh) it.node.nodeValue = it.text.replace(/\S/g, () => GLITCH[Math.floor(Math.random() * GLITCH.length)]);   // no flash of the final text
    const done = glitch(fresh, "in", inMs);
    setTimeout(() => document.body.classList.remove("glitching"), 600);
    await done;
  } finally { document.body.classList.remove("glitching"); glitchBusy = false; }
}
async function setLang(l) {
  if (l === LANG || glitchBusy) return;
  try { localStorage.setItem("p5lang", l); } catch { /* private mode */ }
  await matrixSwap(() => applyLang(l));
}

async function api(path, opts = {}) {
  const o = { ...opts, headers: { "X-Requested-With": "p5assets", "X-Lang": LANG, ...(opts.headers || {}) } };     // the header protects writing requests when a login is set (CSRF)
  if (o.json !== undefined) { o.method = o.method || "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(o.json); delete o.json; }
  const r = await fetch("/api" + path, o);
  if (o.method && o.method !== "GET" && r.ok && /^\/(items|collection|trash|changes)/.test(path)) refreshUpcomingSoon();
  let data = null;
  try { data = await r.json(); } catch { /* not json */ }
  if (r.status === 401 && data && data.auth && !path.startsWith("/auth/")) { showLogin(); throw new Error(T("Anmeldung erforderlich")); }     // session expired or logged out elsewhere
  if (!r.ok) { const err = new Error((data && data.detail) || T("Fehler {0}", r.status)); err.status = r.status; err.data = data; throw err; }
  return data;
}

function toast(msg, kind = "", action = null) {
  const t = h("div", { class: "toast " + kind }, msg,
    action ? h("button", { class: "tbtn", onclick: async () => { t.remove(); await action.fn(); } }, action.label) : null);
  $("#toasts").append(t);
  setTimeout(() => t.remove(), action ? 9000 : kind === "bad" ? 6000 : 3200);
}
/** "Ersetzt ✓ [Rückgängig]": the previous poster is in the trash for 30 days, one tap brings it back. */
function undoToast(msg, r, draw) {
  toast(msg, "ok", r && r.trash ? { label: T("Rückgängig"), fn: async () => {
    try {
      const res = await api(`/trash/${r.trash}/restore`, { method: "POST" });
      toast(T("Wiederhergestellt ✓"), "ok");
      if (res.item) { S.rain.add(res.item.id + "|poster"); draw ? draw(res.item) : loadItems().then(renderGrid); }
      else loadItems().then(renderGrid);
    } catch (e) { toast(e.message, "bad"); }
  } } : null);
}
const busy = async (btn, fn) => {
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = old; }
};
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const uid = p => p + Math.random().toString(36).slice(2, 8);
const seasonNum = k => k === "poster" ? -1 : parseInt(k.split("-")[1], 10);
const SEASON_MAX = 9999;      // parse_slot_key takes up to four digits; the tile flow itself has no cap
const slotLabel = (k, type) => k === "poster" ? (type === "movie" ? T("Poster") : T("Serienposter")) : seasonNum(k) === 0 ? T("Specials") : T("Staffel ") + seasonNum(k);

/* ---------------------------------------------------------------- icons --- */
const ICONS = {
  eye: [{ d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" }, { c: [12, 12, 3] }],
  copy: [{ d: "M9 9h11v11H9z" }, { d: "M5 15H4V4h11v1" }],
  upload: [{ d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }, { d: "M17 8l-5-5-5 5" }, { d: "M12 3v12" }],
  folder: [{ d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" }],
  // two arrows chasing each other in a circle (rotates while a scan is running)
  sync: [{ d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }, { d: "M21 3v5h-5" }, { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" }, { d: "M8 16H3v5" }],
  terminal: [{ d: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }, { d: "M6.5 9.5l3 2.5-3 2.5" }, { d: "M12.5 15.5h4.5", cls: "cur" }],
  list: [{ d: "M8 6h13" }, { d: "M8 12h13" }, { d: "M8 18h13" }, { d: "M3 6h.01" }, { d: "M3 12h.01" }, { d: "M3 18h.01" }],
  gear: [{ d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" }, { c: [12, 12, 3] }],
  chevl: [{ d: "M15 5l-7 7 7 7" }],
  chevr: [{ d: "M9 5l7 7-7 7" }],
  back: [{ d: "M19 12H5" }, { d: "M12 19l-7-7 7-7" }],
  file: [{ d: "M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" }, { d: "M14 2v6h6" }, { d: "M8 13h8" }, { d: "M8 17h6" }],
  search: [{ c: [11, 11, 8] }, { d: "M21 21l-4.3-4.3" }],
  chart: [{ d: "M4 20V11" }, { d: "M10 20V4" }, { d: "M16 20v-7" }, { d: "M22 20H2" }],
  cal: [{ d: "M3 5h18v16H3z" }, { d: "M3 10h18" }, { d: "M8 3v4" }, { d: "M16 3v4" }],
  tv: [{ d: "M3 5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" }, { d: "M10 9l5 2.5-5 2.5z" }, { d: "M8 21h8" }],
  ticket: [{ d: "M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" }, { d: "M13 5v2" }, { d: "M13 11v2" }, { d: "M13 17v2" }],
  disc: [{ c: [12, 12, 9.5] }, { c: [12, 12, 2.5] }],
  // two squares with swap arrows (replace)
  replace: [{ d: "M4 2.5h6A1.5 1.5 0 0 1 11.5 4v6A1.5 1.5 0 0 1 10 11.5H4A1.5 1.5 0 0 1 2.5 10V4A1.5 1.5 0 0 1 4 2.5z" }, { d: "M14 12.5h6a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 14 12.5z" }, { d: "M15 6h4.5" }, { d: "M17.5 3.5L20 6l-2.5 2.5" }, { d: "M9 18H4.5" }, { d: "M6.5 15.5L4 18l2.5 2.5" }],
  download: [{ d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }, { d: "M7 10l5 5 5-5" }, { d: "M12 15V3" }],
  undo: [{ d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" }, { d: "M3 3v5h5" }],
  build: [{ d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" }],
  trash: [{ d: "M3 6h18" }, { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" }, { d: "M10 11v6" }, { d: "M14 11v6" }, { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" }],
};
function icon(name, size = 18) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  for (const p of ICONS[name]) {
    const el = document.createElementNS(ns, p.c ? "circle" : "path");
    if (p.cls) el.setAttribute("class", p.cls);
    if (p.c) { el.setAttribute("cx", p.c[0]); el.setAttribute("cy", p.c[1]); el.setAttribute("r", p.c[2]); } else el.setAttribute("d", p.d);
    svg.append(el);
  }
  return svg;
}

/* ------------------------------------------------------------ state --- */
const DEFAULT_FILTER = "plexmissing";   // what a Plex user sees first: titles that are in Plex but have no poster
const S = { st: null, langs: [], items: [], total: 0, filter: DEFAULT_FILTER, q: "", lib: "", letter: null, letters: {}, allTotal: 0, req: 0, pending: 0, ctl: null, stats: null, nopost: false, io: null, hist: [], dimTries: 0, world: "", poll: null, step: "", reached: 0, rain: new Set(), view: "", colFilter: "all", colLetter: "", hideUnreleased: null, sortRelease: false };
const cfg = () => S.st.config;
const curWorld = () => cfg().worlds.find(w => w.id === S.world) || cfg().worlds[0];
const weakDefault = { wOn: true, w: 1000, rOn: true };
const weakCfg = () => { try { return { ...weakDefault, ...JSON.parse(localStorage.getItem("p5weak") || "{}") }; } catch { return { ...weakDefault }; } };
const saveWeak = v => { try { localStorage.setItem("p5weak", JSON.stringify(v)); } catch { /* private mode */ } };
/** A poster is "weak" if it is narrower than the chosen width and/or not 2:3 (same rule as the server's). */
function weakSlot(it) {
  const c = weakCfg();
  for (const [k, sl] of Object.entries(it.slots || {})) {
    if (sl.extra || !sl.exists || !sl.w) continue;
    if ((c.wOn && sl.w < c.w) || (c.rOn && Math.abs(sl.w / sl.h - 2 / 3) > 0.04)) return { key: k, w: sl.w, h: sl.h };
  }
  return null;
}
const scopeStats = () => S.stats || worldStats();
const worldStats = () => (S.st.summary.worlds || {})[S.world] || { items: 0, slots: 0, missing: 0, complete_items: 0 };

const worldColor = w => { const hue = w && w.hue != null ? w.hue : 140, t = themeOf(hue); return `hsl(${hue} ${t.sat}% ${t.lit}%)`; };
const hueVars = w => { const hue = w && w.hue != null ? w.hue : 140, t = themeOf(hue); return `--h:${hue};--sat:${t.sat}%;--lit:${t.lit}%`; };
function setAccent() {
  const w = curWorld();
  const hue = w && w.hue != null ? w.hue : 140, t = themeOf(hue), st = document.documentElement.style;
  st.setProperty("--h", hue); st.setProperty("--sat", t.sat + "%"); st.setProperty("--lit", t.lit + "%");
  try { localStorage.setItem("p5hue", hue); } catch { /* the login page uses it to pick the colour of the last world */ }
}

async function loadState() {
  S.st = await api("/state");
  const saved = (() => { try { return localStorage.getItem("p5world"); } catch { return null; } })();
  if (!cfg().worlds.some(w => w.id === S.world)) S.world = cfg().worlds.some(w => w.id === saved) ? saved : cfg().worlds[0].id;
  setAccent();
}
async function savePatch(patch) { const r = await api("/config", { json: { patch } }); S.st.config = r; return r; }

const weakParams = () => { const c = weakCfg(), p = {}; if (c.wOn) p.weak_w = c.w; if (c.rOn) p.weak_r = "1"; return p; };
/** A search always covers ALL titles of the world, whatever tab is open (the tab only applies without a search). */
const effFilter = () => S.q.trim() ? "all" : S.filter;
const hideUnreleased = () => (S.hideUnreleased ??= lsGet("p5hideunrel") !== "0");        // default: titles that are not released yet are hidden in "All missing"
const todayIso = () => new Date().toISOString().slice(0, 10);
const isFuture = iso => !!iso && iso > todayIso();
/** The next season of a series that is not aired yet: [number, date] or null. */
function nextSeason(it) {
  const s = it.release && it.release.seasons;
  const list = s ? Object.entries(s).filter(([, d]) => isFuture(d)).sort((a, b) => a[1].localeCompare(b[1])) : [];
  return list.length ? [+list[0][0], list[0][1]] : null;
}
const fmtDay = iso => { const d = new Date(iso + "T00:00:00"); return isNaN(d) ? iso : d.toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" }); };
const COL_AZ_MIN = 12;   // collections: the A–Z bar already helps with a dozen
const AZ_MIN = 150;   // from this many titles on the list is split by first letter instead of one endless page
async function loadItems(append = false) {
  // S.lib is "lib:<Plex library>" or "src:<Sonarr/Radarr instance>"
  const id = ++S.req, q = S.q.trim();
  if (S.ctl) S.ctl.abort();                   // typing fast: the answer to an older keystroke is not needed any more
  const ctl = S.ctl = new AbortController(), sig = { signal: ctl.signal };
  S.pending++;
  try { return await loadItemsInner(append, id, q, sig); }
  catch (e) { if (e.name === "AbortError") return; throw e; }
  finally { S.pending--; }
}
async function loadItemsInner(append, id, q, sig) {
  // S.lib: "" = all | "type:movie|show" = all movie/series sources combined | "lib:<Plex library>" | "src:<Sonarr/Radarr instance>"
  const scope = { type: S.lib.startsWith("type:") ? S.lib.slice(5) : "", library: S.lib.startsWith("lib:") ? S.lib.slice(4) : "", source: S.lib.startsWith("src:") ? S.lib.slice(4) : "" };
  const query = (letter, limit, offset) => new URLSearchParams({ world: S.world, q: S.q, filter: effFilter(), letter, ...scope,
    ...(effFilter() === "comingsoon" && S.nopost ? { nopost: "1" } : {}), ...(effFilter() === "missing" ? { hide_unreleased: hideUnreleased() ? "1" : "0", sort: S.sortRelease ? "release" : "" } : {}), ...weakParams(), offset, limit });
  if (S.filter === "collections") {                // the tab of the Plex collections: its own list, the search filters by name
    const [r0, cr] = await Promise.all([api("/items?" + new URLSearchParams({ world: S.world, filter: "all", limit: 1, ...scope }), sig), api("/collections?" + new URLSearchParams({ world: S.world, q: S.q }), sig)]);
    if (id !== S.req) return;
    S.stats = r0.stats; S.items = []; S.total = 0; S.collections = cr.collections.filter(g => !g.hidden);
    return;
  }
  const total = letters => Object.values(letters || {}).reduce((a, b) => a + b, 0);
  const useLetters = S.filter === "all" && !q;   // only the tab "Alle" is split by letter
  let letter = useLetters ? (S.letter ?? "") : "";
  if (useLetters && S.letter === null) {          // first view of a big list: start with "#" (or the first letter that exists)
    const r0 = await api("/items?" + query("", 1, 0), sig);
    if (id !== S.req) return;
    S.letters = r0.letters; S.allTotal = total(r0.letters);
    const keys = Object.keys(r0.letters).sort((a, b) => a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b));
    S.letter = letter = S.allTotal <= AZ_MIN ? "" : keys[0] || "";
  }
  const r = await api("/items?" + query(letter, 120, append ? S.items.length : 0), sig);
  if (id !== S.req) return;                       // a newer request (typing, filter) has taken over
  if (useLetters) {
    S.letters = r.letters; S.allTotal = total(r.letters);
    if (letter && !r.letters[letter]) { S.letter = null; return loadItemsInner(false, id, q, sig); }   // the letter is empty in this selection
  }
  S.stats = r.stats;
  S.items = append ? S.items.concat(r.items) : r.items;
  S.total = r.total;
}

function startPolling() {
  clearInterval(S.poll);
  S.poll = setInterval(async () => {
    try {
      const was = S.st.summary.running;
      S.st.summary = await api("/status");
      if (S.view === "dash") { updateHero(); if (was && !S.st.summary.running) { S.dimTries = 0; await loadItems(); renderGrid(); checkAlerts(); loadUpcoming(); } }
      if (!S.st.summary.running) clearInterval(S.poll);
    } catch { /* ignore */ }
  }, 1500);
}

/* =============================================================== FX === */
const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾅﾆﾇﾈﾉ0123456789Z:.=*+-<>|";
const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

function runRain(canvas, ms, color, transparent) {
  const w = canvas.width = canvas.clientWidth || 200, hgt = canvas.height = canvas.clientHeight || 300;
  const ctx = canvas.getContext("2d"), fs = 13, cols = Math.ceil(w / fs);
  const drops = Array.from({ length: cols }, () => -Math.random() * (hgt / fs) * 0.6);
  const speed = Array.from({ length: cols }, () => 0.5 + Math.random() * 0.9);
  const t0 = performance.now();
  ctx.font = fs + "px monospace";
  (function frame(now) {
    if (now - t0 > ms) return;
    ctx.globalCompositeOperation = transparent ? "destination-out" : "source-over";
    ctx.fillStyle = transparent ? "rgba(0,0,0,.14)" : "rgba(0,0,0,.09)";
    ctx.fillRect(0, 0, w, hgt);
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < cols; i++) {
      const y = drops[i] * fs;
      const g = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      ctx.fillStyle = "#e8fff0"; ctx.fillText(g, i * fs, y);
      ctx.fillStyle = color; ctx.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], i * fs, y - fs);
      drops[i] += speed[i];
      if (y > hgt && Math.random() > 0.96) drops[i] = -Math.random() * 10;
    }
    requestAnimationFrame(frame);
  })(t0);
}

/** Matrix rain that "dissolves" into the poster underneath. */
function rainEl() {
  const box = h("div", { class: "rain" }), canvas = h("canvas");
  box.append(canvas);
  if (reduced()) { setTimeout(() => box.remove(), 50); return box; }
  requestAnimationFrame(() => runRain(canvas, 1500, getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#00ff66", true));
  setTimeout(() => box.remove(), 1800);
  return box;
}

/** While a tile is being saved, matrix rain loops over its poster: instant feedback for a drop / upload (the dissolving rain follows when the new picture is in). */
function busyTile(key, on) {
  document.querySelectorAll(`.poster[data-key="${key.replace(/"/g, "")}"]`).forEach(p => {
    p.querySelectorAll(".saving").forEach(e => e.remove());
    if (!on) return;
    const box = h("div", { class: "rain saving" }, h("canvas"));
    p.append(box);
    if (!reduced()) requestAnimationFrame(() => runRain(box.firstChild, 120000, getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#00ff66", false));
  });
}

function worldTransition(world, mid) {
  if (reduced()) { mid(); return; }
  const hue = world && world.hue != null ? world.hue : 140;
  const fx = h("div", { class: "worldfx", style: `--c:${worldColor(world)}` }, h("canvas"), h("div", { class: "wfplanet" }, planetSvg(hue, 256)));
  document.body.append(fx);
  requestAnimationFrame(() => runWormhole($("canvas", fx), hue, 1300));
  setTimeout(mid, 650);                 // the colour changes while the screen is covered
  setTimeout(() => fx.remove(), 1350);
}

/* --------------------------------------------------------------- footer --- */
async function loadVersion() {
  try {
    const v = await api("/version"), foot = $("#foot");
    const link = (text, href) => href ? h("a", { href, target: "_blank", rel: "noopener" }, text) : h("span", {}, text);
    fill(foot, h("span", {}, "p5assets ", h("b", {}, v.version)),
      v.branch ? link(T("Branch: {0}", v.branch), v.branch_url) : null,
      v.commit_short ? link(T("Commit {0}", v.commit_short), v.commit_url) : null,
      h("a", { href: "#", onclick: e => { e.preventDefault(); checkNews(true); } }, T("Neuigkeiten")),
      h("a", { href: "#", onclick: e => { e.preventDefault(); diagPage(); } }, T("Diagnose")),
      h("a", { href: "#", onclick: e => { e.preventDefault(); location.reload(); } }, T("Neu laden")),
      S.auth && S.auth.enabled ? h("a", { href: "#", onclick: async e => { e.preventDefault(); await api("/auth/logout", { method: "POST" }); location.reload(); } }, T("Abmelden")) : null,
      h("span", { id: "fscan", class: "fscan" }), link("GitHub ↗", v.repo));
    paintScanned();
  } catch { /* footer is optional */ }
}

/* ----------------------------------------------- trash / orphans / cleanup --- */
/** "1 Titel" / "3 Titel": the number with the right singular or plural form. */
// number + noun: German forms are used as written; English comes from the table (lower case; "Ordner#sg" / "Ordner#pl" for words that look the same in both numbers in German)
const pl = (n, one, many) => {
  const word = n === 1 ? one : many;
  if (LANG === "de") return `${n} ${word}`;
  return `${n} ${T(one === many ? word + (n === 1 ? "#sg" : "#pl") : word).toLowerCase()}`;
};
/** Verb form that goes with a count: "1 Kachel fehlt", "3 Kacheln fehlen". */
const fehlt = n => T(n === 1 ? "fehlt" : "fehlen");
const fmtBytes = b => b >= 1048576 ? (b / 1048576).toFixed(1) + T(" MB") : Math.max(1, Math.round(b / 1024)) + T(" KB");
const fmtWhen = ts => new Date(ts * 1000).toLocaleString(LOCALE, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const REASON = { get replace() { return T("ersetzt"); }, get delete() { return T("gelöscht"); }, get orphan() { return T("verwaister Ordner"); }, get restore() { return T("vor Wiederherstellung"); } };

/** "✕" that clears a search field with one tap (only visible while there is text); Esc in the field does the same. */
function clearBtn(input) {
  const btn = h("button", { type: "button", class: "sclear", "aria-label": T("Suche leeren"), title: T("Suche leeren"), hidden: !input.value,
    onclick: () => { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); btn.hidden = true; input.focus(); } }, "✕");
  input.addEventListener("input", () => { btn.hidden = !input.value; });
  input.addEventListener("keydown", e => { if (e.key === "Escape" && input.value) { e.stopPropagation(); btn.click(); } });
  return btn;
}
const normText = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const LIST_SEARCH_MIN = 8;      // a search field is only worth it for longer lists
/** Small search field for a list inside a window; calls onInput(normalized text) while typing. */
function listSearch(onInput) {
  const input = h("input", { type: "search", placeholder: T("Suchen …"), autocomplete: "off", enterkeyhint: "search", oninput: e => onInput(normText(e.target.value).trim()) });
  return h("div", { class: "search lsearch" }, icon("search", 16), input, clearBtn(input));
}

/** "Papierkorb & Aufräumen": the trash (replaced/deleted posters, 30 days) and folders that belong to no title any more. */
function openCleanup(initial = "trash") {
  let tab = initial;
  const body = h("div"), tabs = h("div", { class: "tabs", style: "position:static" });
  const m = modal(T("Papierkorb, Verlauf & Aufräumen"), h("div", {}, tabs, body));
  const slotNames = g => (g.slot || "").split(", ").filter(Boolean).map(k => { try { return slotLabel(k, g.type || "show"); } catch { return k; } }).join(", ");
  const refresh = () => { loadItems().then(renderGrid); api("/status").then(r => { S.st.summary = r; updateHero(); }); };

  async function drawTrash() {
    fill(body, h("div", { class: "empty", style: "padding:30px" }, h("span", { class: "spin" })));
    const r = await api("/trash"), gs = r.groups;
    const total = gs.reduce((a, g) => a + g.size, 0);
    const list = h("div"), count = h("span", { class: "hint", style: "margin:0" });
    const rowEl = g => {
      const file = g.files.find(f => !f.dir);
      const days = Math.max(0, Math.ceil((g.expires * 1000 - Date.now()) / 86400000));
      const slots = slotNames(g);
      return h("div", { class: "trow" },
        file ? h("img", { loading: "lazy", alt: "", src: `/api/trash/${g.id}/file/${file.n}` }) : h("div", { class: "noth" }, g.files.some(f => f.dir) ? icon("folder", 20) : "＋"),
        h("div", { class: "grow" }, h("b", {}, g.title || "—"), h("div", { class: "hint", style: "margin:0" }, [slots, REASON[g.reason] || g.reason].filter(Boolean).join(" · ")),
          h("div", { class: "hint", style: "margin:0" }, T("{0} · {1} · noch {2}", fmtWhen(g.ts), fmtBytes(g.size), pl(days, "Tag", "Tage")))),
        h("button", { class: "btn sm primary", onclick: async e => {
          try { await busy(e.currentTarget, () => api(`/trash/${g.id}/restore`, { method: "POST" })); toast(T("Wiederhergestellt ✓"), "ok"); refresh(); drawTrash(); }
          catch (err) { toast(err.message, "bad"); }
        } }, T("Wiederherstellen")),
        h("button", { class: "btn sm danger", title: T("Endgültig löschen"), onclick: async () => { await api("/trash/" + g.id, { method: "DELETE" }); drawTrash(); } }, icon("trash", 14)));
    };
    const items = gs.map(g => ({ el: rowEl(g), hay: normText([g.title, slotNames(g), REASON[g.reason] || g.reason, ...g.files.map(f => f.orig)].join(" ")) }));
    const apply = q => {
      const vis = items.filter(i => !q || i.hay.includes(q));
      fill(list, vis.length ? vis.map(i => i.el) : h("div", { class: "empty", style: "padding:30px" }, T("Nichts gefunden.")));
      count.textContent = (q ? T("{0} von {1} {2}", vis.length, gs.length, gs.length === 1 ? T("Eintrag") : T("Einträgen")) : pl(gs.length, "Eintrag", "Einträge")) + ` · ${fmtBytes(total)}`;
    };
    apply("");
    fill(body,
      h("p", { class: "hint", style: "margin-top:0" }, T("Ersetzte und gelöschte Poster bleiben {0} hier (höchstens 2 GB). „Wiederherstellen“ legt das alte Bild zurück.", pl(r.keep_days, "Tag", "Tage"))),
      gs.length ? h("div", { class: "row wrap", style: "margin-bottom:10px" }, count, h("span", { class: "spacer" }),
        gs.length >= LIST_SEARCH_MIN ? listSearch(apply) : null,
        h("button", { class: "btn sm danger", onclick: async () => { if (!confirm(T("Papierkorb ganz leeren? Das kann nicht rückgängig gemacht werden."))) return; await api("/trash", { method: "DELETE" }); drawTrash(); } }, T("Papierkorb leeren"))) : null,
      gs.length ? list : h("div", { class: "empty", style: "padding:30px" }, T("Der Papierkorb ist leer.")));
  }

  async function drawOrphans() {
    fill(body, h("div", { class: "empty", style: "padding:30px" }, h("span", { class: "spin" }), T(" Suche verwaiste Ordner …")));
    const r = await api("/orphans?world=" + encodeURIComponent(S.world));
    if (!r.folders) { fill(body, h("div", { class: "empty" }, T("Verwaiste Ordner lassen sich nur mit Ordnerstruktur (asset_folders) prüfen."))); return; }
    if (r.blocked) { fill(body, h("div", { class: "status bad" }, "[ !! ] " + r.blocked)); return; }
    const sel = new Set();
    const list = h("div"), go = h("button", { class: "btn primary", disabled: true });
    let visible = [], filtered = false;
    const items = r.orphans.map(o => {
      const input = h("input", { type: "checkbox", onchange: e => { e.target.checked ? sel.add(o.path) : sel.delete(o.path); sync(); } });
      return { o, input, hay: normText(o.name + " " + o.path),
        el: h("label", { class: "trow orph" }, input,
          h("div", { class: "grow" }, h("b", {}, o.name), h("div", { class: "hint", style: "margin:0" }, `${o.path} · ${pl(o.files, "Datei", "Dateien")} · ${fmtBytes(o.size)} · ${fmtWhen(o.mtime)}`))) };
    });
    const toggleAll = h("button", { class: "btn sm", onclick: () => {
      const all = visible.length && visible.every(i => sel.has(i.o.path));
      visible.forEach(i => { i.input.checked = !all; i.input.dispatchEvent(new Event("change")); });
    } }, T("Alle wählen"));
    const sync = () => {
      go.textContent = T("{0} in den Papierkorb", sel.size); go.disabled = !sel.size;
      const all = visible.length && visible.every(i => sel.has(i.o.path));
      toggleAll.textContent = T(filtered ? (all ? "Treffer abwählen" : "Treffer wählen") : (all ? "Alle abwählen" : "Alle wählen"));
    };
    const count = h("span", { class: "hint", style: "margin:0" });
    const apply = q => {
      filtered = !!q; visible = items.filter(i => !q || i.hay.includes(q));
      fill(list, visible.length ? visible.map(i => i.el) : h("div", { class: "empty", style: "padding:30px" }, T("Nichts gefunden.")));
      count.textContent = q ? T("{0} von {1} {2}", visible.length, items.length, items.length === 1 ? T("Ordner") : T("Ordnern")) : pl(items.length, "Ordner", "Ordner");
      sync();
    };
    go.onclick = async () => {
      if (!confirm(TP(sel.size, "Einen Ordner in den Papierkorb verschieben? Er lässt sich dort 30 Tage lang wiederherstellen.", "{0} Ordner in den Papierkorb verschieben? Sie lassen sich dort 30 Tage lang wiederherstellen."))) return;
      const res = await busy(go, () => api("/orphans/trash", { json: { world: S.world, paths: [...sel] } }));
      toast(T("{0} im Papierkorb", pl(res.moved, "Ordner", "Ordner")), "ok", res.trash ? { label: T("Rückgängig"), fn: async () => { await api(`/trash/${res.trash}/restore`, { method: "POST" }); toast(T("Wiederhergestellt ✓"), "ok"); } } : null);
      drawOrphans();
    };
    apply("");
    fill(body,
      h("p", { class: "hint", style: "margin-top:0" }, T("Ordner in „{0}“ mit Postern oder Staffelbildern, zu denen es keinen Titel mehr gibt: weder in Plex noch in Sonarr/Radarr. Titel, die Sonarr oder Radarr noch kennen (auch angekündigte), bleiben geschützt.", curWorld().name)),
      r.orphans.length ? [h("div", { class: "row wrap", style: "margin-bottom:8px" }, toggleAll, count, h("span", { class: "spacer" }),
          r.orphans.length >= LIST_SEARCH_MIN ? listSearch(apply) : null, go), list]
        : h("div", { class: "empty", style: "padding:30px" }, T("[ OK ] Keine verwaisten Ordner gefunden.")));
  }

  /** History: every change of a poster with a small picture of the new version, the old one (while the trash still has it) and "Wiederherstellen". */
  async function drawHistory() {
    const SRC = { upload: T("Upload"), builder: T("Builder"), online: T("Online-Wahl"), plex: T("Plex"), import: T("Import"), copy: T("Kopiert"), all: T("Auf alle"), delete: T("Gelöscht"), restore: T("Wiederhergestellt") };
    const list = h("div"), count = h("span", { class: "hint", style: "margin:0" }), moreBtn = h("button", { class: "btn sm", hidden: true }, T("Mehr laden"));
    const st = { q: "", source: "", offset: 0 };
    const q = h("input", { type: "text", placeholder: T("Titel suchen …"), "aria-label": T("Titel suchen …"), style: "flex:1;min-width:160px;width:auto", oninput: e => { clearTimeout(q.t); q.t = setTimeout(() => { st.q = e.target.value; load(true); }, 250); } });
    const sel = h("select", { "aria-label": T("Quelle"), style: "width:auto", onchange: e => { st.source = e.target.value; load(true); } }, h("option", { value: "" }, T("Alle Quellen")), Object.entries(SRC).map(([k, v]) => h("option", { value: k }, v)));
    const slotName = (e) => e.slot === "collection" ? T("Collection-Poster") : (() => { try { return slotLabel(e.slot, e.type || "show"); } catch { return e.slot; } })();
    const rowEl = e => h("div", { class: "trow" },
      e.before != null && e.gid ? h("img", { loading: "lazy", alt: "", title: T("Vorher"), src: `/api/trash/${e.gid}/file/${e.before}` }) : h("div", { class: "noth", title: T("Vorher: nichts") }, "＋"),
      h("span", { class: "hint", style: "margin:0", "aria-hidden": "true" }, "→"),
      e.pic ? h("img", { loading: "lazy", alt: "", title: T("Nachher"), src: `/api/changes/${e.id}/picture` }) : h("div", { class: "noth", title: T("Nachher: nichts") }, e.source === "delete" ? "✕" : "—"),
      h("div", { class: "grow" }, h("b", {}, e.title || "—"), h("div", { class: "hint", style: "margin:0" }, [slotName(e), SRC[e.source] || e.source].join(" · ")), h("div", { class: "hint", style: "margin:0" }, fmtWhen(e.ts))),
      h("button", { class: "btn sm", disabled: !e.can_restore, title: e.can_restore ? T("Den Stand vor dieser Änderung wiederherstellen") : T("Die alte Version ist nicht mehr im Papierkorb"),
        onclick: async ev => { try { await busy(ev.currentTarget, () => api(`/trash/${e.gid}/restore`, { method: "POST" })); toast(T("Wiederhergestellt ✓"), "ok"); refresh(); load(true); } catch (err) { toast(err.message, "bad"); } } }, T("Wiederherstellen")));
    async function load(reset) {
      if (reset) { st.offset = 0; list.replaceChildren(); }
      const r = await api("/changes?" + new URLSearchParams({ world: S.world, q: st.q, source: st.source, limit: 60, offset: st.offset }));
      r.entries.forEach(e => list.append(rowEl(e)));
      st.offset += r.entries.length; moreBtn.style.display = st.offset >= r.total ? "none" : "";
      count.textContent = TP(r.total, "Ein Eintrag", "{0} Einträge");
      if (!r.total) fill(list, h("div", { class: "empty", style: "padding:30px" }, T("Noch keine Änderungen aufgezeichnet.")));
    }
    moreBtn.onclick = () => load(false);
    fill(body, h("div", { class: "row wrap", style: "margin-bottom:8px" }, q, sel, h("span", { class: "spacer" }), count), list, h("div", { style: "text-align:center;margin-top:10px" }, moreBtn));
    await load(true);
  }

  const draw = () => {
    fill(tabs, [["trash", T("Papierkorb")], ["history", T("Verlauf")], ["orphans", T("Verwaiste Ordner")]].map(([k, label]) => h("button", { class: "tab" + (tab === k ? " on" : ""), onclick: () => { tab = k; draw(); } }, label)));
    (tab === "trash" ? drawTrash : tab === "history" ? drawHistory : drawOrphans)().catch(e => fill(body, h("div", { class: "status bad" }, e.message)));
  };
  draw();
}

/* ------------------------------------------------------------ what's new --- */
/** Once per version a short notice (the headlines); the full list, grouped by version, is behind "Neuigkeiten" in the footer. */
async function checkNews(all = false) {
  try {
    const r = await api("/news");
    if (all) { if (!r.all.length) toast(T("Keine Neuigkeiten"), "ok"); else openNews(r.all); return; }
    if (r.show) openNewsNotice(r);
  } catch { /* optional */ }
}
const markNewsSeen = (ids, version = false) => api("/news/seen", { json: { ids, version } }).catch(() => {});

function openNewsNotice(r) {
  const done = () => { markNewsSeen([], true); m.close(); };
  const m = modal(T("Neu in Version {0}", r.version), h("div", {},
    h("p", { class: "hint", style: "margin-top:0" }, T("{0}, zum Beispiel:", pl(r.count, "Neuerung", "Neuerungen"))),
    h("ul", { class: "newshl" }, r.highlights.map(t => h("li", {}, t))),
    h("p", { class: "hint" }, T("Alle Neuigkeiten findest du jederzeit unten in der Fußzeile unter „Neuigkeiten“."))),
    [h("button", { class: "btn primary", onclick: () => { done(); openNews(); } }, T("Alle ansehen")),
      h("button", { class: "btn", onclick: done }, T("Schließen"))]);
}

async function openNews(list) {
  if (!list) { try { list = (await api("/news")).all; } catch { return; } }
  const byVer = new Map();
  list.forEach(e => { if (!byVer.has(e.version)) byVer.set(e.version, []); byVer.get(e.version).push(e); });
  const m = modal(T("Neuigkeiten"), h("div", {},
    [...byVer].map(([v, es]) => [h("h3", { class: "newsver" }, T("Version ") + v),
      es.map(e => h("div", { class: "newsrow" },
        h("div", { class: "grow" }, h("b", {}, e.title), h("div", { class: "hint", style: "margin:3px 0 0" }, e.text)),
        e.action ? h("button", { class: "btn sm primary", onclick: () => { m.close(); markNewsSeen([e.id]); runNewsAction(e.action.target); } }, e.action.label) : null))])),
    [h("button", { class: "btn primary", onclick: () => { markNewsSeen(list.map(e => e.id)); m.close(); } }, T("Schließen"))]);
}

async function runNewsAction(target) {
  const [kind, arg] = target.split(":");
  if (kind === "settings") { await wizard(true); goStep(arg); }
  else if (kind === "cleanup") openCleanup(arg);
  else if (kind === "tab") { if (S.view !== "dash") dashboard(); S.filter = arg; renderChips(); await loadItems(); renderGrid(); }
}

/* ------------------------------------------------------------ log alert --- */
// The log button shows new warnings/errors since the log page was opened last: filled button + counter + pulse
// (not only a colour, because a world can be red or orange itself).
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
async function checkAlerts(markSeen) {
  try {
    if (S.logSeen == null) S.logSeen = +(lsGet("p5logseen") || 0);
    const r = await api(`/logs/alerts?since=${S.logSeen}`);
    if (markSeen) { S.logSeen = r.seq; lsSet("p5logseen", r.seq); r.errors = 0; r.warnings = 0; }
    S.alert = r; paintAlert();
  } catch { /* the indicator is optional */ }
}
function paintAlert() {
  const b = $("#logbtn"); if (!b) return;
  const a = S.alert || { errors: 0, warnings: 0 }, hue = (curWorld() || {}).hue ?? 140;
  const nearRed = hue >= 340 || hue <= 20, nearAmber = hue > 20 && hue <= 65;
  b.classList.toggle("alert-err", a.errors > 0);
  b.classList.toggle("alert-warn", !a.errors && a.warnings > 0);
  b.classList.toggle("nearred", a.errors > 0 && nearRed);
  b.classList.toggle("nearamber", !a.errors && a.warnings > 0 && nearAmber);
  $(".lbadge", b).textContent = a.errors || a.warnings || "";
  const parts = [a.errors ? TP(a.errors, "{0} neuer Fehler", "{0} neue Fehler") : null, a.warnings ? TP(a.warnings, "{0} neue Warnung", "{0} neue Warnungen") : null].filter(Boolean);
  b.title = parts.length ? T("Logs – ") + parts.join(", ") : T("Logs");
}
setInterval(() => { if (S.view === "dash") { checkAlerts(); paintScanned(); } }, 60000);

/* ------------------------------------------------------------ routing --- */
async function boot() {
  try { S.auth = await api("/auth/state"); } catch (e) { app.append(h("div", { class: "empty" }, T("Backend nicht erreichbar: ") + e.message)); return; }
  if (S.auth.enabled && !S.auth.authenticated) return showLogin();
  loadVersion();
  try { await loadState(); S.langs = await api("/languages"); } catch (e) { app.append(h("div", { class: "empty" }, T("Backend nicht erreichbar: ") + e.message)); return; }
  if (!S.st.onboarded) return wizard();
  dashboard();
}

// "/" jumps to the search field of the current page (start page or the list in an open window)
document.addEventListener("keydown", e => {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,textarea,select,[contenteditable]")) return;
  const wraps = document.querySelectorAll(".modalwrap"), top = wraps[wraps.length - 1];
  const q = top ? top.querySelector("input[type=search]") : S.view === "dash" ? $("#q") : null;
  if (q) { e.preventDefault(); q.focus(); q.select(); }
});

/** The logo always leads to the start page (not on the login page, not during the first setup). */
function goHome() {
  if (S.view === "login" || S.view === "wiz" && !S.wizSettings) return;
  if (S.view === "wiz") return closeSettings();
  if (S.view === "logs") clearInterval(S.logTimer);
  if (S.view !== "dash") { S.q = ""; S.filter = DEFAULT_FILTER; dashboard(); return; }
  S.q = ""; S.filter = DEFAULT_FILTER; S.letter = null; const q = $("#q"); if (q) q.value = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
  loadItems().then(() => { renderChips(); renderGrid(); });
}
function logoEl(word) {
  const clickable = !(S.view === "wiz" && !S.wizSettings);
  return h("div", { class: "logo" + (clickable ? " home" : ""), ...(clickable ? { role: "link", tabindex: "0", title: T("Zur Startseite"), onclick: goHome,
    onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goHome(); } } } : {}) },
    h("i", { class: "logomark", "aria-hidden": "true" }, "p5"), h("span", {}, word, h("u", {}, "_")));
}

/* ============================================================ statistics === */
const STAT_COLORS = ["var(--accent)", "#33d6ff", "#ffcc00", "#ff7ad9", "#b388ff", "#ff8a4c", "#8aa39a"];
/** The numbers of the statistics page as a CSV file: section, name, value. */
function statsCsv(d) {
  const rows = [["section", "name", "value"], ["general", "world", d.world], ["general", "titles", d.titles], ["history", "since", d.history.since ? new Date(d.history.since * 1000).toISOString().slice(0, 10) : ""],
    ["history", "total", d.history.total], ["history", "deleted", d.history.deleted], ["history", "restored", d.history.restored]];
  Object.entries(d.history.by_source).forEach(([k, n]) => rows.push(["source", k, n]));
  Object.entries(d.history.providers).forEach(([k, n]) => rows.push(["online_provider", k, n]));
  d.history.weekly.forEach(([day, n]) => rows.push(["week", day, n]));
  Object.entries(d.quality.buckets).forEach(([k, n]) => rows.push(["quality", k, n]));
  rows.push(["quality", "avg_width", d.quality.avg_width], ["quality", "bytes", d.quality.bytes]);
  Object.entries(d.waiting).forEach(([k, n]) => rows.push(["waiting", k, n]));
  Object.entries(d.builder).filter(([, v]) => typeof v === "number").forEach(([k, n]) => rows.push(["builder", k, n]));
  Object.entries(d.storage).forEach(([k, n]) => rows.push(["storage", k, n]));
  const cell = v => /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const blob = new Blob(["\ufeff" + rows.map(r => r.map(cell).join(",")).join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  const a = h("a", { href: URL.createObjectURL(blob), download: `p5assets-statistics-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function statsPage() {
  S.view = "stats"; clearInterval(S.logTimer); clearInterval(S.upTimer);
  checkAlerts(true);
  const back = () => dashboard();
  const csvBtn = h("button", { class: "btn sm", disabled: true, title: T("Die Zahlen dieser Seite als CSV-Datei (für Excel o. ä.)") }, icon("download", 15), T("Als CSV speichern"));
  const body = h("div", { class: "statsgrid" }, h("div", { class: "empty" }, h("span", { class: "spin" }), T(" Zähle …")));
  fill(app,
    h("header", { class: "top" }, h("div", { class: "in" }, logoEl("stats"), h("div", { class: "spacer" }),
      h("button", { class: "btn tb", onclick: back }, icon("back"), h("span", { class: "lbl" }, T("Zurück zum Dashboard"))),
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: () => wizard(true) }, icon("gear", 20)))),
    h("main", {}, h("div", { class: "stathead" }, h("h1", { class: "stath" }, T("Statistik")), csvBtn), body));
  let d;
  try { d = await api("/stats?world=" + encodeURIComponent(S.world)); } catch (e) { fill(body, h("div", { class: "status bad" }, e.message)); return; }
  csvBtn.disabled = false; csvBtn.onclick = () => statsCsv(d);
  const card = (title, ...kids) => h("section", { class: "statcard" }, h("h3", {}, title), ...kids);
  const pct = (n, t) => t ? Math.round(n / t * 100) : 0;
  const pie = (title, rows, note) => {
    const total = rows.reduce((s, r) => s + r.n, 0);
    let acc = 0;
    const stops = rows.filter(r => r.n).map((r, i) => { const from = acc / total * 100; acc += r.n; return `${r.color} ${from}% ${acc / total * 100}%`; });
    const ring = h("div", { class: "pie", style: total ? `background:conic-gradient(${stops.join(",")})` : "" }, h("div", {}, h("b", {}, total), h("span", {}, T("Poster"))));
    return card(title, h("div", { class: "piewrap" }, ring, h("div", { class: "legend" }, rows.map(r => h("div", { class: "lrow" + (r.n ? "" : " zero") },
      h("i", { style: `background:${r.color}` }), h("span", { class: "lname" }, r.label), h("b", {}, r.n), h("small", {}, total ? pct(r.n, total) + " %" : "")))), ), note ? h("p", { class: "hint" }, note) : null);
  };
  const bars = (title, rows, note, fmt = x => x) => {
    const max = Math.max(1, ...rows.map(r => r.n));
    return card(title, h("div", { class: "bars" }, rows.map((r, i) => h("div", { class: "brow2" }, h("span", { class: "bname" }, r.label),
      h("div", { class: "btrack" }, h("div", { class: "bfill", style: `width:${r.n / max * 100}%;background:${r.color || STAT_COLORS[i % STAT_COLORS.length]}` })), h("b", {}, fmt(r.n))))), note ? h("p", { class: "hint" }, note) : null);
  };
  const kv = (title, rows, note) => card(title, h("div", { class: "kvs" }, rows.filter(Boolean).map(([k, v, go]) => h("div", { class: "kv" }, h("span", {}, k), go ? h("button", { class: "link", onclick: go, title: T("Anzeigen") }, v) : h("b", {}, v)))), note ? h("p", { class: "hint" }, note) : null);
  const hs = d.history, since = hs.since ? new Date(hs.since * 1000).toLocaleDateString(LOCALE) : null;
  const SRC = { builder: T("Mit p5assets gebaut"), online: T("Online gewählt"), upload: T("Selbst hochgeladen"), plex: T("Aus Plex übernommen"), import: T("Import (ZIP, Ordner)"), copy: T("Kopiert"), all: T("Auf mehrere Kacheln") };
  const order = ["builder", "online", "upload", "plex", "import", "copy", "all"];
  const sinceNote = since ? T("Seit {0} (so lange gibt es den Verlauf); frühere Poster sind nicht erfasst.", since) : T("Noch keine Änderungen aufgezeichnet.");
  const prov = Object.entries(hs.providers).sort((a, b) => b[1] - a[1]).map(([k, n], i) => ({ label: k === "?" ? T("unbekannt") : k, n, color: STAT_COLORS[i % STAT_COLORS.length] }));
  const weeks = hs.weekly, wmax = Math.max(1, ...weeks.map(w => w[1]));
  const goTab = f => () => { S.filter = f; S.letter = null; dashboard(); };
  const q = d.quality, w = d.waiting, b = d.builder, st = d.storage;
  const MODE = { logo: T("Logo"), text: T("Text"), none: T("Ohne") };
  fill(body,
    pie(T("Woher die Poster stammen"), order.map((k, i) => ({ label: SRC[k], n: hs.by_source[k], color: STAT_COLORS[i % STAT_COLORS.length] })), sinceNote),
    bars(T("Online-Quellen"), prov.length ? prov : [], T("Online gewählte Poster nach Quelle. ThePosterDB und MediUX zählen, wenn das Bild über ihren Tab abgelegt wurde; sonst gilt es als selbst hochgeladen.")),
    card(T("Aktivität"), h("div", { class: "weeks" }, weeks.map(([day, n], wi) => h("div", { class: "week", title: `${new Date(day + "T00:00:00").toLocaleDateString(LOCALE)}: ${n}` },
      h("b", {}, n || ""), h("div", { class: "wbar", style: `height:${Math.max(n ? 6 : 2, n / wmax * 110)}px` }), h("small", {}, (weeks.length - 1 - wi) % 3 === 0 ? new Date(day + "T00:00:00").toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit" }) : "")))),
      h("p", { class: "hint" }, T("Neu gesetzte Poster pro Woche (die letzten 12 Wochen). Gelöscht: {0} · wiederhergestellt: {1}", hs.deleted, hs.restored))),
    kv(T("Wartet auf dich"), [[T("In Plex ohne Poster"), w.missing_plex, w.missing_plex ? goTab("plexmissing") : null], [T("Später suchen"), w.search_later, w.search_later ? goTab("watch") : null],
      [T("Bald erscheinend"), w.soon], [T("Noch nicht erschienen, ohne Poster"), w.unreleased_missing, w.unreleased_missing ? goTab("missing") : null], [T("Coming Soon ohne Poster"), w.coming_soon, w.coming_soon ? goTab("comingsoon") : null]]),
    bars(T("Qualität"), [{ label: T("ab 1000 px Breite"), n: q.buckets.hd }, { label: T("500 bis 999 px"), n: q.buckets.mid, color: "#ffcc00" }, { label: T("unter 500 px"), n: q.buckets.low, color: "#ff4d5e" }],
      T("{0} Poster, davon {1} mit bekannter Größe; durchschnittlich {2} px breit, zusammen {3}.", q.posters, q.known, q.avg_width, fmtBytes(q.bytes))),
    kv(T("Poster-Builder"), [[T("Gespeicherte Looks"), b.looks], [T("mit Logo"), b.with_logo], ...Object.entries(b.modes).map(([k, n]) => [T("Modus: {0}", MODE[k] || k), n]),
      [T("Vorlagen"), b.presets], [T("Standard-Look"), b.default || T("eingebaut")], ...b.fonts.slice(0, 3).map(([f, n], i) => [i ? "" : T("Beliebteste Schrift"), `${f} (${n})`])]),
    kv(T("Speicher"), [[T("Assets-Ordner (Poster dieser Welt)"), fmtBytes(st.assets_bytes)], [T("Papierkorb"), `${fmtBytes(st.trash_bytes)} · ${pl(st.trash_groups, "Eintrag", "Einträge")}`],
      [T("Vorschaubilder (Cache)"), `${fmtBytes(st.thumbs_bytes)} · ${st.thumbs_files}`], [T("Bilder des Verlaufs"), fmtBytes(st.history_bytes)]]));
}

/* ========================================================== diagnosis === */
async function diagPage() {
  S.view = "diag"; clearInterval(S.logTimer); clearInterval(S.upTimer);
  checkAlerts(true);
  const back = () => dashboard();
  const body = h("div", { class: "diag" }, h("div", { class: "empty" }, h("span", { class: "spin" }), T(" Prüfe …")));
  const again = h("button", { class: "btn sm", onclick: () => run() }, icon("sync", 15), T("Erneut prüfen"));
  fill(app,
    h("header", { class: "top" }, h("div", { class: "in" }, logoEl("diag"), h("div", { class: "spacer" }),
      h("button", { class: "btn tb", onclick: back }, icon("back"), h("span", { class: "lbl" }, T("Zurück zum Dashboard"))),
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: () => wizard(true) }, icon("gear", 20)))),
    h("main", {}, h("div", { class: "stathead" }, h("h1", { class: "stath" }, T("Diagnose")), again),
      h("p", { class: "hint", style: "margin-top:0" }, T("Prüft, ob alles erreichbar und in Ordnung ist, wovon p5assets abhängt. Es wird nichts verändert.")), body));
  const GROUPS = [["connections", T("Verbindungen")], ["sources", T("Bildquellen")], ["storage", T("Speicher")], ["library", T("Bibliothek")], ["system", T("System")]];
  const MARK = { ok: "✓", warn: "!", bad: "✕", off: "–" };
  async function run() {
    again.disabled = true;
    fill(body, h("div", { class: "empty" }, h("span", { class: "spin" }), T(" Prüfe …")));
    let r;
    try { r = await api("/diagnostics"); } catch (e) { fill(body, h("div", { class: "status bad" }, e.message)); again.disabled = false; return; }
    const bad = r.checks.filter(c => c.state === "bad").length, warn = r.checks.filter(c => c.state === "warn").length;
    fill(body,
      h("div", { class: "diagsum " + (bad ? "bad" : warn ? "warn" : "ok") }, bad ? TP(bad, "Ein Problem gefunden", "{0} Probleme gefunden") : warn ? TP(warn, "Ein Hinweis", "{0} Hinweise") : T("Alles in Ordnung")),
      GROUPS.map(([g, title]) => { const rows = r.checks.filter(c => c.group === g); return rows.length ? h("section", { class: "statcard" }, h("h3", {}, title),
        rows.map(c => h("div", { class: "drow " + c.state }, h("span", { class: "dmark", "aria-hidden": "true" }, MARK[c.state]), h("b", {}, c.label), h("span", { class: "ddetail" }, c.detail)))) : null; }));
    again.disabled = false;
  }
  run();
}

/* =============================================================== logs === */
async function logsPage() {
  S.view = "logs";
  checkAlerts(true);
  clearInterval(S.logTimer);
  const st = { file: "p5assets.log", entries: [], offset: 0, level: "ALL", q: "", auto: true, live: true, full: false, files: await api("/logs") };
  const LEVELS = ["DEBUG", "INFO", "WARNING", "ERROR"];
  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(2) + T(" MB") : (b / 1024).toFixed(2) + T(" KB");
  const view = h("div", { class: "logview" }), count = h("span", { class: "hint" }), title = h("div"), liveBadge = h("button", { class: "livebadge" });
  const chips = h("div", { class: "lvlchips" }), fileSel = h("select"), q = h("input", { type: "search", placeholder: T("Zum Filtern tippen …"), value: "" });
  const toggle = h("input", { type: "checkbox", checked: true, onchange: e => { st.auto = e.target.checked; if (st.auto) view.scrollTop = view.scrollHeight; } });

  const visible = () => st.entries.filter(e => (st.level === "ALL" || e.level === st.level) && (!st.q || `${e.ts} ${e.level} ${e.src} ${e.msg}`.toLowerCase().includes(st.q.toLowerCase())));
  // "Probleme": warnings and errors that repeat, grouped (numbers and quoted names count as the same) with how often and when last; a click filters the list
  const problems = h("div", { class: "logprob", hidden: true });
  const normMsg = m => m.replace(/„[^“]*“|"[^"]*"|'[^']*'/g, "…").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase();
  function renderProblems() {
    const groups = new Map();
    for (const e of st.entries) {
      if (e.level !== "WARNING" && e.level !== "ERROR") continue;
      const k = e.level + "|" + e.src + "|" + normMsg(e.msg), g = groups.get(k) || { level: e.level, src: e.src, msg: e.msg, n: 0, last: e.ts };
      g.n++; g.last = e.ts || g.last; g.msg = e.msg; groups.set(k, g);
    }
    const top = [...groups.values()].filter(g => g.n > 1).sort((a, b) => b.n - a.n).slice(0, 6);
    problems.hidden = !top.length;
    if (!top.length) return;
    fill(problems, h("div", { class: "probhead" }, h("b", {}, T("Probleme")), h("span", { class: "hint", style: "margin:0" }, T("Wiederholte Warnungen und Fehler, zusammengefasst. Ein Klick filtert die Liste."))),
      top.map(g => h("button", { class: "probrow lv-" + g.level, type: "button", title: T("Nur diese Meldung zeigen"), onclick: () => { st.q = g.msg.slice(0, 40); q.value = st.q; renderLines(); } },
        h("span", { class: "lvl" }, `[${g.level}]`), h("span", { class: "probn" }, `${g.n} ×`), h("span", { class: "msg" }, g.msg), h("span", { class: "hint", style: "margin:0" }, T("zuletzt {0}", g.last || "")))));
  }
  function renderLines() {
    renderProblems();
    const list = visible(), shown = list.slice(-5000);
    fill(view, shown.length ? shown.map(e => h("div", { class: "ll lv-" + e.level },
      e.ts ? h("span", { class: "ts" }, `[${e.ts}]`) : null, " ", h("span", { class: "lvl" }, `[${e.level}]`), " ",
      e.src ? [h("span", { class: "src" }, e.src), h("span", { class: "sep" }, " | ")] : null, h("span", { class: "msg" }, e.msg)))
      : h("div", { class: "empty", style: "padding:30px" }, st.entries.length ? T("Keine Einträge für diesen Filter.") : T("Noch keine Einträge.")));
    count.textContent = TP(list.length, "{0} Eintrag", "{0} Einträge") + (list.length > shown.length ? T(" (letzte {0} angezeigt)", shown.length) : "");
    if (st.auto) view.scrollTop = view.scrollHeight;
  }
  function renderHead() {
    const f = st.files.find(x => x.name === st.file) || { size: 0 };
    fill(title, h("div", { class: "row" }, icon("file", 20), h("div", {}, h("b", {}, st.file), h("div", { class: "hint", style: "margin:0" }, st.full ? T("Alle Einträge werden angezeigt") : T("Die letzten 1000 Einträge werden angezeigt")))));
    fill(fileSel, st.files.map(x => h("option", { value: x.name, selected: x.name === st.file }, `${x.name}  (${fmtSize(x.size)})`)));
    const isLive = st.live && st.file === "p5assets.log";
    liveBadge.className = "livebadge" + (isLive ? " on" : "");
    fill(liveBadge, h("i"), isLive ? T("Live") : T("Pausiert"));
    const counts = Object.fromEntries(LEVELS.map(l => [l, st.entries.filter(e => e.level === l).length]));
    fill(chips, h("button", { class: "lvl-chip all" + (st.level === "ALL" ? " on" : ""), onclick: () => { st.level = "ALL"; renderHead(); renderLines(); } }, T("All Levels"), h("small", {}, st.entries.length)),
      LEVELS.map(l => h("button", { class: `lvl-chip lv-${l}` + (st.level === l ? " on" : ""), onclick: () => { st.level = l; renderHead(); renderLines(); } }, `[${l}]`, h("small", {}, counts[l]))));
  }
  async function load(full = false) {
    st.full = full;
    const r = await api(`/logs/read?file=${encodeURIComponent(st.file)}&tail=${full ? 20000 : 1000}`);
    st.entries = r.entries; st.offset = r.offset; st.files = await api("/logs"); renderHead(); renderLines();
  }
  async function tick() {
    if (S.view !== "logs") return clearInterval(S.logTimer);
    if (!st.live || st.file !== "p5assets.log") return;
    try {
      const r = await api(`/logs/read?file=${encodeURIComponent(st.file)}&offset=${st.offset}`);
      if (r.reset) { st.entries = r.entries; } else if (r.entries.length) { st.entries = st.entries.concat(r.entries).slice(-20000); }
      st.offset = r.offset;
      if (r.reset || r.entries.length) { renderHead(); renderLines(); }
    } catch { /* ignore a failed poll */ }
  }
  fileSel.onchange = async e => { st.file = e.target.value; await load(false); };
  q.oninput = debounce(e => { st.q = q.value; renderLines(); }, 150);
  liveBadge.onclick = () => { st.live = !st.live; renderHead(); };

  fill(app,
    h("header", { class: "top" }, h("div", { class: "in" },
      logoEl("logs"),
      h("div", { class: "spacer" }),
      h("button", { class: "btn tb", onclick: async () => { clearInterval(S.logTimer); await checkAlerts(true); dashboard(); } }, icon("back"), h("span", { class: "lbl" }, T("Zurück zum Dashboard"))),
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: async () => { clearInterval(S.logTimer); await checkAlerts(true); wizard(true); } }, icon("gear", 20)))),
    h("main", {},
      h("div", { class: "logcard" },
        h("div", { class: "row wrap", style: "align-items:flex-end" },
          h("div", { style: "min-width:260px;flex:1;max-width:440px" }, h("label", { class: "f", style: "margin-top:0" }, T("Logdatei wählen")), fileSel),
          h("div", { class: "spacer" }),
          h("label", { class: "switch", title: T("Automatisch ans Ende scrollen") }, h("span", {}, T("Auto-scroll")), toggle, h("i")),
          h("button", { class: "btn", onclick: () => load(st.full) }, icon("sync", 16), T("Refresh")),
          h("button", { class: "btn", onclick: () => load(true) }, icon("file", 16), T("Load full log file")),
          h("a", { class: "btn", href: "#", onclick: e => { e.currentTarget.href = `/api/logs/download?file=${encodeURIComponent(st.file)}`; } }, icon("download", 16), T("Download")),
          h("button", { class: "btn danger", onclick: async () => {
            if (!confirm(T("„{0}“ wirklich leeren? Das kann nicht rückgängig gemacht werden.", st.file))) return;
            await api(`/logs?file=${encodeURIComponent(st.file)}`, { method: "DELETE" }); await load(false); toast(T("Log geleert"), "ok");
          } }, icon("trash", 16), T("Clear"))),
        h("div", { class: "row wrap", style: "align-items:flex-end;margin-top:16px;border-top:1px solid var(--line);padding-top:14px" },
          h("div", { class: "grow", style: "min-width:240px" }, h("label", { class: "f", style: "margin-top:0" }, T("Logs durchsuchen")), h("div", { class: "clearwrap" }, q, clearBtn(q))),
          h("div", {}, h("label", { class: "f", style: "margin-top:0" }, T("Nach Level filtern")), chips))),
      h("div", { class: "logcard", style: "padding:0;margin-top:18px" },
        problems,
        h("div", { class: "row loghead" }, title, h("div", { class: "spacer" }), count, liveBadge),
        h("div", { class: "loghint" }, h("b", {}, T("Tipp: ")), T("Mit der Suche und den Level-Filtern grenzt du die Anzeige ein. Warnungen und Fehler sind farbig markiert. Tokens und API-Keys werden nie ins Log geschrieben.")),
        view)));
  await load(false);
  S.logTimer = setInterval(tick, 2000);
}


/* ========================================================== dashboard === */
function dashboard(opts) {
  const keep = !!(opts && opts.keep === true);       // after a language switch: rebuild from the data we already have
  S.view = "dash";
  const qInput = h("input", { type: "search", placeholder: T("Titel suchen …"), title: T("Tastenkürzel: / springt hierher"), id: "q", value: S.q, autocomplete: "off", enterkeyhint: "search", "aria-label": T("Titel suchen"), oninput: debounce(async e => { S.q = e.target.value; await loadItems(); renderChips(); renderGrid(); }, 150) });
  setAccent();
  const ws = cfg().worlds;
  fill(app,
    h("header", { class: "top" }, h("div", { class: "in" },
      logoEl("assets"),
      ws.length > 1 ? h("div", { class: "worlds", title: T("Welt wechseln") }, ws.map(w =>
        h("button", { class: w.id === S.world ? "on" : "", style: `--c:${worldColor(w)}`, title: w.name, onclick: () => switchWorld(w.id) }, planetSvg(w.hue ?? 140, 20), w.name))) : null,
      langSwitch(),
      h("div", { class: "spacer" }),
      // desktop: one small group with two pickers (images/ZIP, whole folder); touch devices: the single normal button
      h("div", { class: "upgroup" }, h("span", { class: "uplab" }, T("Poster hochladen:")),
        h("button", { class: "upb", title: T("Poster-Dateien oder ZIPs wählen – p5assets ordnet sie automatisch den Titeln zu"), "aria-label": T("Bilder oder ZIPs wählen"), onclick: () => pickFiles(f => importFiles(f), true) }, icon("file", 18)),
        h("button", { class: "upb", title: T("Ordner wählen – oder Ordner und Dateien einfach ins Fenster ziehen"), "aria-label": T("Ordner wählen"), onclick: () => pickFiles(f => importFiles(f), true, true) }, icon("folder", 18))),
      h("button", { class: "btn tb uptouch", title: T("Poster-Dateien oder ZIPs wählen – p5assets ordnet sie automatisch den Titeln zu"), onclick: () => pickFiles(f => importFiles(f), true) }, icon("upload"), h("span", { class: "lbl" }, T("Poster hochladen"))),
      h("span", { class: "vsep" }),
      h("span", { class: "scanago", id: "scanago" }),
      h("button", { class: "btn tb", id: "scanbtn", title: T("Plex, Sonarr/Radarr und die Assets-Ordner neu einlesen"), onclick: doScan }, icon("sync"), h("span", { class: "lbl" }, T("Scannen"))),
      h("button", { class: "btn tb icon", title: T("Papierkorb & Aufräumen: ersetzte Poster zurückholen (30 Tage) und verwaiste Ordner entfernen"), onclick: () => openCleanup() }, icon("trash", 20)),
      h("button", { class: "btn tb icon", title: T("Statistik"), onclick: statsPage }, icon("chart", 20)),
      h("button", { class: "btn tb icon logbtn", id: "logbtn", title: T("Logs"), onclick: logsPage }, icon("terminal", 20), h("span", { class: "lbadge" })),
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: () => wizard(true) }, icon("gear", 20)),
    )),
    h("main", {}, h("div", { id: "hero" }, h("div", { id: "status", class: "statusline", hidden: true }), h("div", { id: "upnext", class: "upnext", hidden: true })), h("div", { id: "tabrow", class: "tabrow" }, h("div", { id: "chips" }), h("div", { id: "srcslot", style: "display:contents" }), h("div", { class: "search" }, icon("search", 16), qInput, clearBtn(qInput))), h("div", { id: "az", class: "azbar" }), h("div", { id: "grid" }), h("div", { id: "az2", class: "azbar" })),
  );
  updateHero();
  if (keep) { paintAlert(); renderChips(); renderGrid(); return; }
  S.dimTries = 0; loadUpcoming();
  checkAlerts();
  if (!S.newsChecked) { S.newsChecked = true; setTimeout(checkNews, 1500); }
  loadItems().then(renderGrid);
  if (S.st.summary.running) startPolling();
  else if (!S.st.summary.scanned_at) doScan();
}

function switchWorld(id) {
  if (id === S.world) return;
  const w = cfg().worlds.find(x => x.id === id);
  worldTransition(w, async () => {
    S.world = id; S.filter = DEFAULT_FILTER; S.q = ""; S.lib = ""; S.letter = null; S.letters = {}; S.stats = null; S.nopost = false; S.upcoming = [];
    try { localStorage.setItem("p5world", id); } catch { /* ignore */ }
    setAccent(); dashboard();
  });
}

async function doScan() {
  S.st.summary = await api("/scan", { method: "POST" });
  updateHero(); startPolling();
}

function updateHero() {
  const hero = $("#hero"); if (!hero) return;
  const s = S.st.summary, c = cfg();
  paintScanned();
  const sb = $("#scanbtn"); if (sb) { sb.disabled = s.running; sb.classList.toggle("spinning", !!s.running); sb.title = s.scanned_at ? T("Zuletzt gescannt\n") + new Date(s.scanned_at * 1000).toLocaleString(LOCALE) : ""; }
  // a slim line, only when there is something to say: scan running, an error, warnings
  const st = $("#status");
  if (st) {
    const lines = [s.running ? h("div", { class: "row" }, h("span", { class: "spin" }), s.progress || T("Scanne …")) : null,
      s.error ? h("div", { class: "status bad" }, "[ !! ] " + s.error) : null, ...(s.warnings || []).map(w => h("div", { class: "status bad" }, "[ !! ] " + w))].filter(Boolean);
    st.hidden = !lines.length;
    fill(st, lines);
  }
  const sig = JSON.stringify([S.world, S.lib, c.libraries.map(l => [l.title, l.enabled, l.world]), c.arr.map(a => [a.name, a.world])]);
  const slot = $("#srcslot");
  if (slot && slot.dataset.sig !== sig) { slot.dataset.sig = sig; fill(slot, sourceSelect()); }
  paintScanned();
  renderChips();
}
/** "Last scanned" lives in the footer. */
/** "vor 5 Min" next to the scan button; the tooltip has the exact time. */
function agoText(ts) {
  const m = Math.floor((Date.now() / 1000 - ts) / 60);
  if (m < 1) return T("gerade eben");
  if (m < 60) return T("vor {0} Min", m);
  const hh = Math.floor(m / 60);
  return hh < 48 ? T("vor {0} Std", hh) : TP(Math.floor(hh / 24), "vor {0} Tag", "vor {0} Tagen");
}
function paintScanned() {
  const ago = $("#scanago"), st = S.st && S.st.summary;
  if (ago) { ago.textContent = st && st.scanned_at ? agoText(st.scanned_at) : ""; ago.title = st && st.scanned_at ? new Date(st.scanned_at * 1000).toLocaleString(LOCALE) : ""; }
  const el = $("#fscan"), s = S.st && S.st.summary;
  if (el) el.textContent = s && s.scanned_at ? T("Zuletzt gescannt: {0}", new Date(s.scanned_at * 1000).toLocaleString(LOCALE)) : "";
}

/* ----------------------------------------------------- "Bald erscheinend" --- */
/** The strip above the list: titles and seasons of Sonarr / Radarr that come out soon (or just did) and have no poster yet. */
let upTimeout = 0;
/** After any change of a poster the strip may be out of date (a title got its poster): reload it shortly after, once. */
function refreshUpcomingSoon() { clearTimeout(upTimeout); upTimeout = setTimeout(() => { if (S.world && S.view === "dash") loadUpcoming(); }, 900); }
async function loadUpcoming() {
  try { const r = await api("/upcoming?world=" + encodeURIComponent(S.world)); S.upcoming = r.enabled ? r.entries : []; } catch { S.upcoming = []; }
  if (S.view === "dash") renderUpcoming();
}
const whenText = d => d > 0 ? TP(d, "in {0} Tag", "in {0} Tagen") : d === 0 ? T("heute") : TP(-d, "seit {0} Tag erschienen", "seit {0} Tagen erschienen");
function upcomingSlide(e) {
  const it = e.item, slot = e.slot, season = slot === "poster" ? null : seasonNum(slot);
  const after = () => { loadUpcoming(); loadItems().then(renderGrid); };
  const full = () => api("/items/" + it.id);
  const build = it.type === "movie" ? async () => openMovieBuilder(await full(), after) : async () => { await openItem(it.id); if (S.seriesBuild) S.seriesBuild(slot); };
  const later = [(slot in (it.watch || {})) ? T("Nicht mehr suchen") : T("Später suchen"), async () => { try { await api(`/items/${it.id}/${slot}/watch`, { json: { on: !(slot in (it.watch || {})) } }); toast(T("Gemerkt: p5assets schaut täglich nach einem besseren Poster"), "ok"); after(); } catch (err) { toast(err.message, "bad"); } }];
  const img = h("img", { alt: "", decoding: "async", draggable: false, onload: ev => { ev.target.classList.add("loaded"); const ph = ev.target.parentNode.querySelector(".ph"); if (ph) ph.remove(); } });
  const box = h("div", { class: "poster uppost", "data-key": it.id + "|" + slot, title: T("Vorschau von TMDb: das Poster ist noch nicht gesetzt") }, h("div", { class: "ph" }, h("div", {}, h("b", {}, "＋"), T("fehlt"))), img,
    h("span", { class: "badge warn b" }, T("Vorschau")), h("span", { class: "upshimmer" }));
  api(`/upcoming-poster?item_id=${encodeURIComponent(it.id)}&slot=${encodeURIComponent(slot)}`).then(r => { if (r.url) img.src = "/api/proxy?url=" + encodeURIComponent(r.url); }).catch(() => {});
  box.append(hoverBar(box, [[T("Hochladen"), () => pickFiles(files => uploadSlot(it, slot, files, after), false), "", "upload"], [T("Online suchen"), async () => searchOnline(await full(), slot, after), "", "search"],
    [T("Bauen"), build, "", "build"], later]));
  box.onclick = async () => { if (isTouch() && !box.classList.contains("show")) { toggleActions(box); return; } if (it.type === "movie") openPreview(await full(), slot, after); else openItem(it.id); };
  const rel = it.release || {};
  const dates = it.type === "movie" ? releaseRows(it) : season != null && rel.seasons && rel.seasons[season] ? h("div", { class: "relrows" }, h("div", { class: "relrow" }, icon("tv", 15), h("b", {}, T("Streaming")), " " + fmtDay(rel.seasons[season]))) : releaseRows(it);
  const enc = encodeURIComponent, term = `${it.title}${it.year ? " " + it.year : ""}`;
  const tmdb = it.tmdb_id || (it.ids || {}).tmdb;
  const link = (text, href) => h("a", { href, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer" }, text + " ↗");
  return h("div", { class: "upslide" }, box, h("div", { class: "upinfo" },
    h("b", { class: "uptitle", title: it.title }, it.title, it.year ? ` (${it.year})` : ""),
    season != null ? h("div", { class: "hint", style: "margin:0" }, slotLabel(slot, "show")) : null,
    h("div", { class: "upwhen" + (e.in_days <= 0 ? " now" : "") }, whenText(e.in_days)), dates,
    h("div", { class: "upchips" }, (it.sources || []).map(sr => h("span", { class: "tag" }, sr)), !it.in_plex ? h("span", { class: "tag warn" }, NOT_IN_PLEX()) : null),
    h("div", { class: "uplinks" }, link("ThePosterDB", `https://theposterdb.com/search?term=${enc(term)}&section=${it.type === "movie" ? "movies" : "shows"}`),
      tmdb ? link("MediUX", `https://mediux.io/${it.type === "movie" ? "movies" : "shows"}/${tmdb}`) : null, siteLinks(it, slot).map(([text, href]) => link(text, href)))));
}
/** Keys: "/" jumps to the search, Esc leaves statistics / logs / diagnosis (and closes dialogs), ← → move the "Coming soon" strip while it is pointed at or focused. */
function initKeys() {
  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const overlay = document.querySelector(".modalwrap, .scrim, .worldfx");
    if (e.key === "Escape" && !overlay && ["stats", "logs", "diag"].includes(S.view) && !typing) { dashboard(); return; }
    if (typing || overlay) return;
    if (e.key === "/" && S.view === "dash") { const q = $("#q"); if (q) { e.preventDefault(); q.focus(); q.select(); } }
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && S.view === "dash" && S.upHot && S.upStep) { e.preventDefault(); S.upStep(e.key === "ArrowRight" ? 1 : -1); }
  });
}
function renderUpcoming() {
  const el = $("#upnext"); if (!el) return;
  clearInterval(S.upTimer);
  const list = S.upcoming || [];
  el.hidden = !list.length;
  if (!list.length) { el.replaceChildren(); return; }
  const track = h("div", { class: "uptrack" }, list.map(upcomingSlide));
  let paused = false, resume = 0;
  const step = dir => {
    const first = track.firstElementChild; if (!first) return;
    const w = first.offsetWidth + 14, end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    if (dir > 0 && end) track.scrollTo({ left: 0, behavior: reduced() ? "auto" : "smooth" });
    else if (dir < 0 && track.scrollLeft <= 4) track.scrollTo({ left: track.scrollWidth, behavior: reduced() ? "auto" : "smooth" });
    else track.scrollBy({ left: dir * w, behavior: reduced() ? "auto" : "smooth" });
  };
  S.upStep = step;
  const nav = (cls, label, dir, txt) => h("button", { class: "btn upnav " + cls, type: "button", "aria-label": label, onclick: () => step(dir) }, icon(txt, 18));
  const wrap = h("div", { class: "upwrap" }, track);
  const navs = h("span", { class: "upnavs" }, nav("up-prev", T("Zurück"), -1, "chevl"), nav("up-next", T("Weiter"), 1, "chevr"));
  fill(el, h("div", { class: "uphead" }, h("b", {}, T("Bald erscheinend")), h("span", { class: "hint", style: "margin:0" }, T("Poster vorbereiten, solange der Titel noch nicht in Plex ist")),
    h("span", { class: "spacer" }), h("span", { class: "hint", style: "margin:0" }, TP(list.length, "Ein Titel", "{0} Titel")), navs), wrap);
  const fits = () => track.scrollWidth <= track.clientWidth + 4;
  requestAnimationFrame(() => navs.hidden = fits());
  const hold = () => { paused = true; S.upHot = true; clearTimeout(resume); };
  const free = (ms = 0) => { S.upHot = false; clearTimeout(resume); resume = setTimeout(() => { paused = false; }, ms); };
  wrap.addEventListener("mouseenter", hold); wrap.addEventListener("mouseleave", () => free());
  wrap.addEventListener("focusin", hold); wrap.addEventListener("focusout", () => free());
  wrap.addEventListener("touchstart", hold, { passive: true }); wrap.addEventListener("touchend", () => free(8000), { passive: true });
  if (!reduced()) S.upTimer = setInterval(() => {
    if (paused || document.hidden || S.view !== "dash" || document.querySelector(".scrim, .modalwrap") || fits() || !el.isConnected) return;
    step(1);
  }, 6000);
}

/** Source filter in the statistic block: all / all movie / all series sources (combined, every title counted once) /
 *  single Plex libraries / single Sonarr+Radarr instances. Ring, numbers and tab counters follow the selection. */
function sourceSelect() {
  const c = cfg();
  const libs = c.libraries.filter(l => l.enabled && l.world === S.world), arrs = c.arr.filter(a => a.world === S.world);
  const hasMovie = libs.some(l => l.type === "movie") || arrs.some(a => a.kind === "radarr");
  const hasShow = libs.some(l => l.type === "show") || arrs.some(a => a.kind === "sonarr");
  const groups = [
    hasMovie && hasShow ? [null, [{ v: "type:movie", label: T("Alle Filmquellen (kombiniert)") }, { v: "type:show", label: T("Alle Serienquellen (kombiniert)") }]] : null,
    libs.length ? [T("Plex-Bibliotheken"), libs.map(l => ({ v: "lib:" + l.title, label: l.title }))] : null,
    arrs.length ? [T("Sonarr / Radarr"), arrs.map(a => ({ v: "src:" + a.name, label: a.name }))] : null,
  ].filter(Boolean);
  const all = groups.flatMap(g => g[1]);
  if (S.lib && !all.some(o => o.v === S.lib)) S.lib = "";
  const opt = o => h("option", { value: o.v, selected: S.lib === o.v }, o.label);
  if (all.length < 2) return null;               // only one source: nothing to choose
  return h("div", { class: "srccell" }, h("label", { class: "srclab" }, T("Quelle")),
    h("select", { title: T("Statistik und Liste nach Quelle einschränken"), onchange: async e => { S.lib = e.target.value; S.letter = null; await loadItems(); renderGrid(); } },
      h("option", { value: "" }, T("Alle Quellen")),
      groups.map(([label, os]) => label ? h("optgroup", { label }, os.map(opt)) : os.map(opt))));
}

/** The user decides what counts as weak: minimum width and/or aspect ratio. */
function weakOptions() {
  const c = weakCfg(), dm = (S.stats && S.stats.dims) || { known: 0, total: 0 };
  const change = async patch => { saveWeak({ ...weakCfg(), ...patch }); renderChips(); await loadItems(); renderGrid(); };
  if (dm.known < dm.total && S.dimTries < 8) {       // the sizes are read in the background after a scan: look again shortly
    clearTimeout(S.dimTimer); S.dimTries++;
    S.dimTimer = setTimeout(async () => { await loadItems(); renderGrid(); }, 4000);
  }
  return h("div", { class: "weakopts" },
    h("label", { class: "opt compact" }, h("input", { type: "checkbox", checked: c.wOn, onchange: e => change({ wOn: e.target.checked }) }), T("Breite unter"),
      h("select", { onchange: e => change({ w: +e.target.value, wOn: true }) }, [600, 800, 1000, 1200, 1500].map(v => h("option", { value: v, selected: v === c.w }, v + " px")))),
    h("label", { class: "opt compact" }, h("input", { type: "checkbox", checked: c.rOn, onchange: e => change({ rOn: e.target.checked }) }), T("Seitenverhältnis nicht 2:3")),
    dm.known < dm.total ? h("span", { class: "hint" }, T("Bildgrößen werden geprüft … {0} von {1}", dm.known, dm.total)) : null);
}

function renderChips() {
  const el = $("#chips"); if (!el) return;
  const c = cfg(), cnt = (S.stats && S.stats.counts) || {};
  const hasExtra = c.arr.some(a => a.world === S.world);
  const chip = (label, key, n, title) => h("button", { class: "chip" + ((S.filter === "collections" ? "collections" : effFilter()) === key ? " on" : ""), title, onclick: async () => { S.filter = key; S.q = ""; const q = $("#q"); if (q) { q.value = ""; q.parentElement.querySelector(".sclear")?.setAttribute("hidden", ""); } renderChips(); await loadItems(); renderGrid(); } },
    label, n != null ? h("small", {}, n) : null);
  fill(el,
    chip(T("In Plex, Poster fehlt"), "plexmissing", cnt.plexmissing, T("In Plex vorhanden, aber bei Kometa fehlt ein Poster oder eine Staffel – das, was in Plex ohne Bild erscheint")),
    cnt.comingsoon > 0 || S.filter === "comingsoon" ? chip(T("Coming Soon"), "comingsoon", cnt.comingsoon, T("Coming-Soon-Titel ({edition-Coming Soon}): in Plex schon sichtbar, brauchen zeitnah ein Poster")) : null,
    chip(T("Alle"), "all", cnt.all),
    chip(T("Alle fehlenden"), "missing", cnt.missing - (hideUnreleased() ? cnt.unreleased_missing || 0 : 0), T("Alles, was ein Poster oder eine Staffel braucht – auch Titel, die nur Sonarr/Radarr kennen und in Plex noch nicht sind")),
    chip(T("Schwache Poster"), "weak", cnt.weak, T("Bilder, die zu schmal sind oder nicht das Seitenverhältnis 2:3 haben (Schwellwerte wählst du selbst)")),
    cnt.watch > 0 || S.filter === "watch" ? chip(T("Später suchen"), "watch", cnt.watch, T("Titel, bei denen du auf ein besseres Poster wartest (z. B. ein Textless-Poster): p5assets schaut täglich nach und meldet neue")) : null,
    cnt.collections > 0 || S.filter === "collections" ? chip(T("Collections"), "collections", cnt.collections, T("Alle Plex-Collections dieser Welt: ansehen, bearbeiten und alle Titel in einem Look bauen")) : null,
    S.filter === "weak" ? weakOptions() : null,
    S.filter === "missing" ? [
      h("label", { class: "chip" + (hideUnreleased() ? " on" : ""), title: T("Titel, die Sonarr/Radarr kennen und die noch nicht erschienen sind, in dieser Liste ausblenden"), style: "display:inline-flex;gap:8px;align-items:center;cursor:pointer" },
        h("input", { type: "checkbox", checked: hideUnreleased(), style: "accent-color:var(--accent)", onchange: async e => { S.hideUnreleased = e.target.checked; try { localStorage.setItem("p5hideunrel", e.target.checked ? "1" : "0"); } catch { /* optional */ } S.letter = null; renderChips(); await loadItems(); renderGrid(); } }),
        hideUnreleased() && cnt.unreleased_missing ? T("noch nicht erschienene ausblenden ({0})", cnt.unreleased_missing) : T("noch nicht erschienene ausblenden")),
      h("label", { class: "chip" + (S.sortRelease ? " on" : ""), title: T("Zuerst die Titel, die als Nächstes erscheinen"), style: "display:inline-flex;gap:8px;align-items:center;cursor:pointer" },
        h("input", { type: "checkbox", checked: S.sortRelease, style: "accent-color:var(--accent)", onchange: async e => { S.sortRelease = e.target.checked; renderChips(); await loadItems(); renderGrid(); } }), T("nach Erscheinungsdatum"))] : null,
    S.filter === "watch" ? h("button", { class: "chip", type: "button", title: T("Jetzt nach neuen Textless-Postern für alle markierten Titel suchen"), onclick: async e => {
      try { const r = await busy(e.currentTarget, () => api("/watch/check", { method: "POST", json: {} })); toast(r.news.length ? TP(r.news.length, "Neue Textless-Poster bei einem Titel gefunden", "Neue Textless-Poster bei {0} Titeln gefunden") : T("Nichts Neues gefunden"), "ok"); await loadItems(); renderGrid(); renderChips(); }
      catch (err) { toast(err.message, "bad"); } } }, T("Jetzt prüfen")) : null,
    S.filter === "comingsoon" ? h("label", { class: "chip" + (S.nopost ? " on" : ""), style: "display:inline-flex;gap:8px;align-items:center;cursor:pointer" },
      h("input", { type: "checkbox", checked: S.nopost, style: "accent-color:var(--accent)", onchange: async e => { S.nopost = e.target.checked; renderChips(); await loadItems(); renderGrid(); } }), T("nur ohne Poster")) : null,
  );
}

function setLetter(l, fromBottom) {
  if (S.letter === l) return;
  S.letter = l; renderAz();
  loadItems().then(() => { renderGrid(); if (fromBottom) window.scrollTo({ top: Math.max(0, ($("#az").offsetTop || 0) - 80), behavior: "smooth" }); });
}

/** A–Z bar above and below the grid (only tab "Alle", only for big lists, hidden while a search is active). */
/** Collections tab: sorted by name, filtered by state ("Fehlend": poster of the collection and/or posters of its titles) and by first letter. */
const colLetterOf = t => { const c = (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : "#"; };
const colMissingPoster = g => !!(g.poster && !g.poster.exists), colMissingTitles = g => g.with_poster < g.total;
const COL_FILTERS = [["all", () => true], ["missing", g => colMissingPoster(g) || colMissingTitles(g)], ["poster", colMissingPoster], ["titles", colMissingTitles]];
function colView() {
  const sorted = [...(S.collections || [])].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true }));
  const pass = (COL_FILTERS.find(f => f[0] === S.colFilter) || COL_FILTERS[0])[1];
  const filtered = sorted.filter(pass), letters = {};
  filtered.forEach(g => { const l = colLetterOf(g.title); letters[l] = (letters[l] || 0) + 1; });
  const useLetters = filtered.length > COL_AZ_MIN && !S.q.trim();
  const letter = useLetters && letters[S.colLetter] ? S.colLetter : "";
  return { sorted, filtered, letters, useLetters, letter, list: letter ? filtered.filter(g => colLetterOf(g.title) === letter) : filtered };
}
function setColLetter(l, fromBottom) {
  S.colLetter = l; renderAz(); renderGrid();
  if (fromBottom) window.scrollTo({ top: Math.max(0, ($("#az").offsetTop || 0) - 80), behavior: "smooth" });
}
function renderAz() {
  if (S.filter === "collections") {
    const v = colView();
    for (const [id, bottom] of [["#az", false], ["#az2", true]]) {
      const el = $(id); if (!el) continue;
      el.hidden = !v.useLetters;
      if (!v.useLetters) { el.replaceChildren(); continue; }
      const b = (label, l, n) => h("button", { class: "az" + (v.letter === l ? " on" : ""), disabled: l !== "" && !n, title: l === "" ? T("Alle Collections ({0})", v.filtered.length) : n ? pl(n, "Collection", "Collections") : T("keine Collections"), onclick: () => setColLetter(l, bottom) }, label);
      fill(el, b(T("Alle"), "", v.filtered.length), b("#", "#", v.letters["#"]), "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(c => b(c, c, v.letters[c])));
    }
    return;
  }
  const show = S.filter === "all" && !S.q.trim() && S.allTotal > AZ_MIN;   // letters only in the tab "Alle"
  for (const [id, bottom] of [["#az", false], ["#az2", true]]) {
    const el = $(id); if (!el) continue;
    el.hidden = !show;
    if (!show) { el.replaceChildren(); continue; }
    const b = (label, l, n) => h("button", { class: "az" + (S.letter === l ? " on" : ""), disabled: l !== "" && !n, title: l === "" ? T("Alle Titel ({0})", S.allTotal) : n ? pl(n, "Titel", "Titel") : T("keine Titel"),
      onclick: () => setLetter(l, bottom) }, label);
    fill(el, b(T("Alle"), "", S.allTotal), b("#", "#", S.letters["#"]), "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(c => b(c, c, S.letters[c])));
  }
}

function renderGrid() {
  if (S.pending) return;                       // a newer load is on its way: keep showing the current list, no intermediate states
  updateHero();                                // statistic and tab counters belong to the chosen source
  renderAz();
  const g = $("#grid"); if (!g) return;
  if (S.filter === "collections") {
    S.cards = new Map();
    const v = colView(), all = S.collections || [];
    const names = { all: T("Alle"), missing: T("Fehlend"), poster: T("Collection-Poster fehlt"), titles: T("Titelposter fehlen") };
    const bar = all.length ? h("div", { class: "colfilters" }, COL_FILTERS.map(([k, f]) => h("button", { class: "chip" + (S.colFilter === k ? " on" : ""), type: "button",
      onclick: () => { S.colFilter = k; S.colLetter = ""; renderAz(); renderGrid(); } }, names[k], h("small", {}, String(all.filter(f).length))))) : null;
    fill(g, bar, v.list.length ? h("div", { class: "colsgrid" }, v.list.map(collectionTile))
      : all.length ? h("div", { class: "empty" }, h("div", { class: "big term" }, T("[ OK ]")), h("h2", {}, T("Alles vollständig!")), T("Keine Collection passt zu diesem Filter."))
      : h("div", { class: "empty" }, h("h2", {}, T("Keine Collections gefunden.")), T("Es erscheinen nur Plex-Collections mit mindestens zwei Titeln. Ausgeblendete findest du unter Einstellungen → Bibliotheken.")));
    return;
  }
  // cards of unchanged titles are reused (no flicker, no reloading of pictures); only the pictures of dropped cards are cancelled
  const old = S.cards || new Map(), fresh = new Map();
  const els = S.items.map(it => { const sig = JSON.stringify(it), c = old.get(it.id); const el = c && c.sig === sig ? c.el : card(it); fresh.set(it.id, { sig, el }); return el; });
  S.cards = fresh;
  const keep = new Set(els);
  g.querySelectorAll(".card").forEach(c => { if (!keep.has(c)) c.querySelectorAll("img").forEach(i => i.removeAttribute("src")); });
  if (!S.items.length) {
    fill(g, h("div", { class: "empty" },
      S.st.summary.running ? h("h2", {}, T("Scanne …")) :
      (S.filter === "missing" || S.filter === "plexmissing") && !S.q && scopeStats().items ? [h("div", { class: "big term" }, T("[ OK ]")), h("h2", {}, T("Alles vollständig!")),
        S.filter === "plexmissing" ? T("In Plex fehlt kein Poster und keine Staffel.") : T("Es fehlt kein Poster und keine Staffel."),
        h("div", { style: "margin-top:14px" }, h("button", { class: "btn", onclick: async () => { S.filter = "all"; renderChips(); await loadItems(); renderGrid(); } }, T("Alle anzeigen")))] :
      !worldStats().items && S.st.summary.error ? [h("h2", {}, T("Der Scan ist fehlgeschlagen")), T("Details stehen oben und im Log. Prüfe die Verbindung zu Plex, Sonarr und Radarr und starte dann einen neuen Scan."),
        h("div", { style: "margin-top:14px" }, h("button", { class: "btn primary", onclick: doScan }, T("Erneut scannen")))] :
      !worldStats().items ? [h("h2", {}, T("Hier ist noch nichts")), T("Ordne dieser Welt in den Einstellungen Bibliotheken oder Sonarr/Radarr zu.")] :
      [h("h2", {}, T("Nichts gefunden")), T("Passe Filter oder Suche an – oder starte einen neuen Scan.")]));
    return;
  }
  fill(g, h("div", { class: "grid", id: "gridin" }, els));
  moreControl(g);
}

/** More titles load by themselves while scrolling (120 at a time); from ~500 loaded cards on a button asks first,
 *  so phones are not overloaded. New cards are appended, the list is not rebuilt. */
const MAX_AUTO = 480;
function moreControl(g) {
  if (S.io) { S.io.disconnect(); S.io = null; }
  g.querySelectorAll(".more, .sentinel").forEach(e => e.remove());
  if (S.items.length >= S.total) return;
  const loadMore = async () => {
    const before = S.items.length, gen = S.req;
    await loadItems(true);
    if (S.req !== gen + 1 || S.items.length === before) return;      // typing/filtering took over meanwhile
    const grid = $("#gridin"); if (!grid) return;
    S.items.slice(before).forEach(it => { const el = card(it); (S.cards ||= new Map()).set(it.id, { sig: JSON.stringify(it), el }); grid.append(el); });
    moreControl($("#grid"));
  };
  if (S.items.length < MAX_AUTO) {
    const sentinel = h("div", { class: "sentinel" });
    g.append(sentinel);
    S.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { S.io.disconnect(); loadMore(); } }, { rootMargin: "900px" });
    S.io.observe(sentinel);
  } else g.append(h("button", { class: "btn more", onclick: async e => { e.currentTarget.disabled = true; await loadMore(); } }, T("Mehr laden ({0})", S.total - S.items.length)));
}

/** `known` = slot counts as "missing" when empty; otherwise it is an optional empty tile. */
function posterBox(item, slot, known = true) {
  const sl = item.slots[slot];
  const exists = !!(sl && sl.exists);
  const wrap = h("div", { class: "poster" + (!exists && known ? " miss" : ""), "data-key": item.id + "|" + slot });
  const placeholder = txt => wrap.append(h("div", { class: "ph" }, h("div", {}, h("b", {}, "＋"), txt)));
  if (exists) {
    wrap.append(h("img", { loading: "lazy", decoding: "async", alt: "", draggable: false, src: `/api/thumb/${item.id}/${slot}?v=${sl.ver || sl.mtime}`, onload: e => e.target.classList.add("loaded"),
      onerror: e => { e.target.remove(); placeholder(T("Bild defekt")); } }));
  } else if (item.in_plex && known && sl && sl.plex_thumb) {
    wrap.append(h("img", { loading: "lazy", alt: "", draggable: false, src: `/api/season-thumb/${item.id}/${slot}`, onload: e => { e.target.classList.add("loaded"); wrap.append(h("span", { class: "badge warn b", title: T("Nur Vorschau aus Plex (kann Overlays enthalten) – kein Kometa-Asset, nicht kopierbar") }, T("Plex-Vorschau"))); },
      onerror: e => { e.target.remove(); placeholder(T("fehlt")); } }));
  } else placeholder(known ? T("fehlt") : T("leer"));
  const key = item.id + "|" + slot;
  if (S.rain.has(key)) { S.rain.delete(key); wrap.append(rainEl()); }
  return wrap;
}

const NOT_IN_PLEX = () => T("Noch nicht in Plex");   // one label for everything Sonarr/Radarr know but Plex does not have yet (no file, not released …)

/** Status of a title as tag descriptors; the colour says what it means (ok = green, warn = yellow, bad = red). */
function statusTags(it) {
  const t = [];
  if (!it.in_plex) t.push({ text: NOT_IN_PLEX(), cls: "warn" });
  if (it.coming_soon) t.push({ text: T("Coming Soon"), cls: "warn" });
  if (it.monitored != null) {
    t.push(it.monitored ? { text: T("überwacht"), cls: "ok" } : { text: T("nicht überwacht"), cls: "" });
  }
  t.push(it.missing ? { text: TP(it.missing, "{0} Kachel fehlt", "{0} Kacheln fehlen"), cls: "bad" } : { text: T("vollständig"), cls: "ok" });
  return t;
}
const itemWorld = it => cfg().worlds.find(w => w.id === it.world);

/** The sources group: Plex / Sonarr / Radarr, the remembered set links and the "＋" to manage them. */
function sourceGroup(it, onEditLinks) {
  const linkTags = (it.links || []).map(l => h("a", { class: "tag", href: l.url, target: "_blank", rel: "noopener noreferrer",
    title: l.label || l.url, style: "text-decoration:none" }, l.provider || T("Set")));
  return h("div", { class: "mg" }, h("span", { class: "mgl" }, T("Quellen")),
    h("div", { class: "mgt" }, [...(it.sources || []).map(s => h("span", { class: "tag" }, s)), ...linkTags,
      onEditLinks ? h("button", { class: "tag", style: "cursor:pointer;background:transparent;font:inherit", title: T("Link zu einem Set hinterlegen oder entfernen"), onclick: onEditLinks }, "＋") : null]));
}
/** The same three labelled groups everywhere: Welt · Quellen · Status. Set links live in the sources group. */
function metaGroups(it, onEditLinks) {
  const world = itemWorld(it);
  const group = (label, tags) => h("div", { class: "mg" }, h("span", { class: "mgl" }, label), h("div", { class: "mgt" }, tags));
  return h("div", { class: "metagroups" },
    world && cfg().worlds.length > 1 ? group(T("Welt"), h("span", { class: "tag", style: `color:${worldColor(world)};border-color:${worldColor(world)}` }, world.name)) : null,
    sourceGroup(it, onEditLinks),
    group(T("Status"), statusTags(it).map(t => h("span", { class: "tag " + t.cls }, t.text))));
}

/** Add or remove the set links of a title: a Mediux set is added when its posters are applied, other sources by hand. */
function editLinks(it, draw) {
  const base = it.type === "collection" ? `/collection-links?id=${encodeURIComponent(it.id)}` : `/items/${it.id}/links`;
  const sep = base.includes("?") ? "&" : "?";
  const provider = h("input", { type: "text", placeholder: T("Quelle (ThePosterDB, MediUX, …)") });
  const url = h("input", { type: "text", placeholder: "https://..." });
  const list = h("div", { style: "margin-top:10px" });
  const fillList = rows => fill(list, rows.length ? rows.map(x => h("div", { class: "row", style: "margin-top:6px;align-items:center;gap:8px" },
    h("a", { href: x.url, target: "_blank", rel: "noopener noreferrer", class: "grow", style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap", title: x.url }, `${x.provider}${x.label ? " – " + x.label : ""}`),
    h("button", { class: "btn sm danger", title: T("Link entfernen"), onclick: async () => {
      try { const r = await api(base + sep + "url=" + encodeURIComponent(x.url), { method: "DELETE" }); it.links = r.links; fillList(r.links); if (draw) draw(it); }
      catch (e) { toast(e.message, "bad"); }
    } }, "✕"))) : h("div", { class: "hint" }, T("Noch keine Links hinterlegt.")));
  fillList(it.links || []);
  modal(T("Quelle verknüpfen"), h("div", {},
    h("p", { class: "hint", style: "margin-top:0" }, T("Zum Beispiel das Set auf ThePosterDB: den Link hier hinterlegen, damit du später zurückfindest. Ein MediUX-Set-Link wird beim Übernehmen automatisch eingetragen.")),
    h("label", { class: "f" }, T("Quelle")), provider,
    h("label", { class: "f" }, T("Link")), url,
    h("div", { class: "row", style: "margin-top:10px" }, h("button", { class: "btn primary", onclick: async () => {
      try {
        const r = await api(base, { method: "POST", json: { provider: provider.value, url: url.value } });
        it.links = r.links; fillList(r.links); if (draw) draw(it); url.value = "";
        toast(T("Link gespeichert"), "ok");
      } catch (e) { toast(e.message, "bad"); }
    } }, T("Speichern"))),
    list));
}
/** Plain-text version of the groups for tooltips. */
/** "ab 14.03.2027" for a title Sonarr / Radarr know that is not released yet; "Termin unbekannt" without a date. Shown under the poster, never on it. */
function expectedText(it) {
  if (!it.unreleased) {                                  // a series in Plex with a season that is still to come
    const n = it.type === "show" ? nextSeason(it) : null;
    return n ? T("{0} ab {1}", n[0] === 0 ? T("Specials") : T("Staffel {0}", n[0]), fmtDay(n[1])).replace(/ (?=\d{2}[./])/g, "\u00a0") : "";
  }
  const d = it.release && it.release.from;
  return d ? T("ab {0}", fmtDay(d)).replace(/ /g, "\u00a0") : T("Termin unbekannt");
}
/** The dates behind it, as text for a tooltip. */
function releaseTip(it) {
  const r = it.release;
  if (it.type === "show" && r && r.seasons) {
    const l = Object.entries(r.seasons).filter(([, d]) => isFuture(d)).sort((p, q) => +p[0] - +q[0]).map(([n, d]) => `${+n === 0 ? T("Specials") : T("Staffel {0}", n)}: ${T("ab {0}", fmtDay(d))}`);
    if (l.length) return l.join("\n");
  }
  if (!r || !it.unreleased) return "";
  return [r.cinema ? T("Kino: {0}", fmtDay(r.cinema)) : null, r.digital ? T("Digital: {0}", fmtDay(r.digital)) : null, r.disc ? T("Disc: {0}", fmtDay(r.disc)) : null,
    r.from && !r.cinema ? T("Streaming: {0}", fmtDay(r.from)) : null].filter(Boolean).join("\n");
}
/** The release dates as rows with the symbols of Radarr (cinema, digital, disc); for series the airing date. */
function releaseRows(it) {
  const r = it.release;
  if (!r) return null;
  const row = (ic, label, d) => d ? h("div", { class: "relrow" }, icon(ic, 15), h("b", {}, label), " " + fmtDay(d)) : null;
  const rows = it.type === "movie" ? [row("ticket", T("Kino"), r.cinema), row("file", T("Digital"), r.digital), row("disc", T("Disc"), r.disc)] : [row("tv", T("Streaming"), r.from)];
  const has = rows.filter(Boolean);
  return has.length ? h("div", { class: "relrows" }, has) : null;
}
function metaText(it) {
  const world = itemWorld(it);
  return [world && cfg().worlds.length > 1 ? T("Welt: {0}", world.name) : null, T("Quellen: {0}", it.sources.join(" · ")), T("Status: {0}", statusTags(it).map(t => t.text).join(" · "))].filter(Boolean).join("\n");
}

function card(item, local, extra) {
  const movie = item.type === "movie";
  const el = h("div", { class: "card" + (movie ? " movie" : ""), onclick: movie ? null : () => openItem(item.id) });
  const box = posterBox(item, "poster");
  const bad = item.missing;
  if (bad) box.append(h("span", { class: "badge bad" }, TP(bad, "{0} fehlt", "{0} fehlen")));
  box.title = metaText(item);
  if (Object.values(item.watch || {}).some(n => n > 0)) box.append(h("span", { class: "badge ok r", title: T("Für diesen Titel gibt es neue Textless-Poster") }, T("Neu")));
  if (!item.in_plex) box.append(h("span", { class: "badge warn b", title: T("Sonarr/Radarr kennen den Titel, in Plex fehlt er noch") }, NOT_IN_PLEX()));
  else if (item.coming_soon) box.append(h("span", { class: "badge warn b", title: T("In Plex als Coming-Soon-Platzhalter sichtbar") }, T("Coming Soon")));
  if (S.filter === "weak") { const wk = weakSlot(item); if (wk) box.append(h("span", { class: "badge warn r", title: T("{0}: {1} × {2} px", slotLabel(wk.key, item.type), wk.w, wk.h) }, `${wk.w}×${wk.h}`)); }
  // a movie has one poster: no detail view, title/year and poster open the preview; the action buttons are built on first use
  const info = h("div", { class: "info", onclick: movie ? () => openPreview(item, "poster", changed) : null, title: movie ? T("Vorschau öffnen") : null },
    h("div", { class: "t", title: item.title }, item.title),
    h("div", { class: "s", title: releaseTip(item) }, [item.year, item.type === "show" ? TP(item.poster_count, "1 Poster", "{0} Poster") : T("Film"), expectedText(item)].filter(Boolean).join(" · ")));
  function changed(it) {
    const i = S.items.findIndex(x => x.id === it.id);
    if (i >= 0) S.items[i] = it;
    if (i >= 0 || local) el.replaceWith(card(it, local));
    if (local) local(it);
    api("/status").then(r => { S.st.summary = r; updateHero(); });
  }
  if (movie && item.folder) {
    let ready = false;
    const ensure = () => { if (!ready) { ready = true; box.append(slotActions(item, "poster", box, changed, extra)); } };
    box.addEventListener("pointerenter", ensure, { once: true });
    box.onclick = () => {
      ensure();
      if (matchMedia("(hover: none)").matches) tapPoster(box, () => openPreview(item, "poster", changed)); else openPreview(item, "poster", changed);
    };
    focusablePoster(box, item.title);
    makeDropTarget(el, files => uploadSlot(item, "poster", files, changed), T("Loslassen: Poster ersetzen"));
  } else if (movie) {
    box.onclick = () => openPreview(item, "poster", changed);
  } else {
    makeDropTarget(el, files => importFiles(files, item.id), T("Loslassen: Bilder den Kacheln zuordnen"));
  }
  el.append(box, info);
  return el;
}

/* =========================================================== item view === */
async function openItem(id) {
  const item = await api("/items/" + id);
  const scrim = h("div", { class: "scrim", onclick: e => { if (e.target === scrim) close(); } });
  const drawer = h("div", { class: "drawer" });
  scrim.append(drawer);
  document.body.append(scrim);
  const onKey = e => { if (e.key === "Escape" && !$(".modalwrap")) close(); };
  document.addEventListener("keydown", onKey);
  function close() {
    scrim.remove(); document.removeEventListener("keydown", onKey);
    if (S.seriesBuildItem === id) S.seriesBuild = S.seriesBuildItem = null;
    api("/status").then(s => { S.st.summary = s; updateHero(); });
    loadItems().then(renderGrid); loadUpcoming();
  }

  let selMode = false, cur = item;
  const sel = new Set();
  // the build mode of this series: also reachable from the online search of one of its posters (start = the poster to begin with)
  const startBuilder = start => openSeriesBuilder({ it: cur, drawer, close, start, back: item => matrixSwap(() => draw(item || cur)) });
  S.seriesBuild = startBuilder; S.seriesBuildItem = id;
  function draw(it) {
    cur = it;
    const have = Object.keys(it.slots).filter(k => it.slots[k].exists);
    for (const k of [...sel]) if (!have.includes(k)) sel.delete(k);
    drawer.classList.toggle("selecting", selMode);
    const keys = ["poster", ...Object.keys(it.slots).filter(k => k !== "poster").sort((a, b) => seasonNum(a) - seasonNum(b))];
    // one placeholder at a time: Specials when they are missing, then the season after the last one this title knows
    const extra = [];
    if (it.type === "show") {
      if (!cfg().assets.ignore_specials && !("season-0" in it.slots)) extra.push("season-0");
      let last = 0;
      for (const k of Object.keys(it.slots)) { const n = seasonNum(k); if (n > last) last = n; }
      for (const s of it.seasons || []) if ((s.number ?? -1) > last) last = s.number;
      extra.push("season-" + (last + 1));
    }
    fill(drawer,
      h("header", {},
        h("button", { class: "btn ghost", onclick: close }, "✕"),
        h("div", { class: "grow" }, h("h2", {}, it.title, it.year ? ` (${it.year})` : ""),
          h("div", { class: "hint", style: "margin:2px 0" }, T("Kometa-Ordner: "), h("code", {}, it.folder || "—")),
          (it.mirror_folders || []).length ? h("div", { class: "hint", style: "margin:2px 0" }, T("Zusätzlich gespeichert in: "), it.mirror_folders.map(f => h("code", {}, f)),
            h("span", { class: "tag ok", style: "margin-left:8px", title: T("Coming-Soon-Platzhalter: Poster werden auch im echten Film-Ordner abgelegt") }, T("Coming Soon gespiegelt"))) : null,
          metaGroups(it, () => editLinks(it, draw)),
          it.type === "show" ? collectionBoxes(it, close) : null),
      ),
      h("div", { class: "body" },
        !it.folder ? h("div", { class: "status bad" }, T("Für diesen Titel ist kein Ordnername bekannt – Upload nicht möglich.")) : null,
        h("p", { class: "hint" }, T("Bild auf eine Kachel ziehen oder anklicken, um es zu ersetzen. Ein vorhandenes Poster lässt sich auf eine andere Kachel ziehen, um es zu kopieren. Mehrere Dateien, Ordner oder eine ZIP auf dieses Fenster ziehen: p5assets ordnet sie automatisch zu und benennt sie Kometa-konform.")),
        it.type === "show" ? downloadBar(it, have) : null,
        h("div", { class: "slots" }, keys.map(k => slotView(it, k, true))),
        extra.length ? h("details", { class: "more-seasons" },
          h("summary", {}, T("Weitere Staffeln: Specials und die nächste Staffel")),
          h("p", { class: "hint" }, T("Nach dem Speichern erscheint automatisch die nächste Staffel.")),
          h("div", { class: "slots" }, extra.map(k => slotView(it, k, false)))) : null),
    );
  }

  /** Download of single tiles (via the tile buttons) or several/all as a ZIP in original quality. */
  function downloadBar(it, have) {
    const zip = keys => downloadUrl(`/api/download-zip/${it.id}?slots=${encodeURIComponent(keys.join(","))}`);
    const upload = h("button", { class: "btn sm primary", title: T("Ordner oder ZIP mit allen Bildern dieser Serie – p5assets ordnet sie den Kacheln zu"), onclick: () => pickSet(files => importFiles(files, it.id, draw, it, true)) }, icon("upload", 14), T("Set hochladen"));
    const tpdb = h("button", { class: "btn sm", title: T("ThePosterDB durchsuchen: im Fenster öffnest du die Suche und legst danach das heruntergeladene Set ab"), onclick: () => openPosterDbSet(it, draw) }, icon("search", 14), T("ThePosterDB"));
    const mediux = h("button", { class: "btn sm", title: T("Die MediUX-Seite dieser Serie öffnen; das heruntergeladene Set legst du danach hier ab"), onclick: () => openMediuxSet(it, draw) }, icon("search", 14), T("MediUX"));
    const build = h("button", { class: "btn sm", title: T("Poster selbst bauen: textloses Poster, Logo oder Titel und Staffeltext"), onclick: () => startBuilder() }, icon("build", 14), T("Bauen"));
    return h("div", { class: "dlbar row wrap" }, selMode ? null : upload, selMode ? null : tpdb, selMode ? null : mediux, selMode ? null : build,
      !have.length ? null : selMode ? [
        h("span", { class: "hint", style: "margin:0" }, T("{0} von {1} ausgewählt – Kacheln antippen", sel.size, have.length)),
        h("button", { class: "btn sm", onclick: () => { if (sel.size === have.length) sel.clear(); else have.forEach(k => sel.add(k)); draw(it); } }, sel.size === have.length ? T("Alle abwählen") : T("Alle wählen")),
        h("button", { class: "btn sm primary", disabled: !sel.size, onclick: () => zip([...sel]) }, icon("download", 14), T("Auswahl als ZIP ({0})", sel.size)),
        h("button", { class: "btn sm", onclick: () => { selMode = false; sel.clear(); draw(it); } }, T("Fertig"))]
      : isTouch() ? [] : [h("button", { class: "btn sm", title: T("Poster in Originalqualität herunterladen"), onclick: () => {
          const m = modal(T("Herunterladen"), h("div", {},
            h("p", { class: "hint", style: "margin-top:0" }, T("Die Poster werden unverändert aus dem Assets-Ordner geladen (Originalqualität).")),
            h("div", { class: "row wrap" },
              h("button", { class: "btn primary", onclick: () => { m.close(); zip(have); } }, icon("download", 16), T("Alle als ZIP ({0})", have.length)),
              h("button", { class: "btn", onclick: () => { m.close(); selMode = true; draw(it); } }, T("Einzelne Poster auswählen …"))),
            h("p", { class: "hint" }, T("Ein einzelnes Poster lädst du über „Herunterladen“ auf seiner Kachel."))));
        } }, icon("download", 14), T("Herunterladen"))]);
  }

  function slotView(it, key, known) {
    const sl = it.slots[key], exists = !!(sl && sl.exists);
    const box = posterBox(it, key, known);
    if (known && !exists) box.append(h("span", { class: "badge bad" }, T("fehlt")));      // a poster that is there needs no tag
    if (sl && sl.only_arr) box.append(h("span", { class: "badge warn b", title: T("Diese Staffel kennt bisher nur Sonarr – in Plex gibt es sie noch nicht") }, NOT_IN_PLEX()));
    const pick = () => pickFiles(files => uploadSlot(it, key, files, draw), false);
    box.append(slotActions(it, key, box, draw));
    const sd = !exists && key !== "poster" && it.release && it.release.seasons && isFuture(it.release.seasons[seasonNum(key)]) ? it.release.seasons[seasonNum(key)] : null;
    const el = h("div", { class: "slot" }, box, h("div", { class: "lab" }, slotLabel(key, it.type), sd ? h("small", { class: "relsmall" }, T("ab {0}", fmtDay(sd))) : null));
    // click on the picture itself: preview (existing) / file dialog (empty); touch screens have no hover, so a tap shows the buttons first
    box.onclick = () => {
      if (selMode) { if (!exists) return; sel.has(key) ? sel.delete(key) : sel.add(key); draw(it); return; }
      if (matchMedia("(hover: none)").matches) { if (exists) tapPoster(box, () => openPreview(it, key, draw)); else toggleActions(box); } else if (exists) openPreview(it, key, draw); else pick();
    };
    focusablePoster(box, `${it.title} - ${slotLabel(key, it.type)}`);
    if (selMode && exists) { box.classList.add("selectable"); if (sel.has(key)) box.classList.add("selected"); box.append(h("span", { class: "selmark" }, sel.has(key) ? "✓" : "")); }
    makeDropTarget(el, files => uploadSlot(it, key, files, draw), T("Loslassen: {0} ersetzen", slotLabel(key, it.type)));
    // Kometa assets can be dragged onto other tiles of this title: the file is copied and renamed Kometa-conform
    if (exists) {
      // draggable everywhere on the poster, also over the overlay buttons (buttons are draggable too, the event bubbles up)
      box.draggable = true; box.querySelectorAll(".ov-btn").forEach(b => { b.draggable = true; });
      box.addEventListener("dragstart", e => { e.dataTransfer.setData("application/x-p5-slot", JSON.stringify({ item: it.id, slot: key })); e.dataTransfer.effectAllowed = "copy"; });
    }
    const isSlotDrag = e => [...(e.dataTransfer?.types || [])].includes("application/x-p5-slot");
    let depth = 0;
    el.addEventListener("dragenter", e => { if (isSlotDrag(e)) { depth++; el.classList.add("copyover"); } });
    el.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; el.classList.remove("copyover"); } });
    el.addEventListener("dragover", e => { if (isSlotDrag(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
    el.addEventListener("drop", async e => {
      if (!isSlotDrag(e)) return;
      e.preventDefault(); e.stopPropagation(); depth = 0; el.classList.remove("copyover");
      let src; try { src = JSON.parse(e.dataTransfer.getData("application/x-p5-slot")); } catch { return; }
      if (src.item !== it.id || src.slot === key) return;
      if (exists && !confirm(T("{0} ist schon belegt. Mit {1} überschreiben?", slotLabel(key, it.type), slotLabel(src.slot, it.type)))) return;
      busyTile(it.id + "|" + key, true);
      try {
        const r = await api(`/items/${it.id}/${key}/copy`, { json: { source: src.slot } });
        undoToast(T("{0} → {1} kopiert ✓", slotLabel(src.slot, it.type), slotLabel(key, it.type)), r, draw);
        S.rain.add(it.id + "|" + key); draw(r.item);
      } catch (err) { toast(err.message, "bad"); } finally { busyTile(it.id + "|" + key, false); }
    });
    return el;
  }
  makeDropTarget(drawer, files => importFiles(files, id, draw, cur));
  draw(item);
}

/** Touch screens: a tap shows the action buttons of one poster at a time. */
function toggleActions(box) {
  document.querySelectorAll(".poster.show").forEach(p => { if (p !== box) p.classList.remove("show", "menu"); });
  box.classList.toggle("show");
}
// touch: the first tap on a poster shows its bar, the second tap on the picture opens the preview; a tap anywhere else hides the bar
function tapPoster(box, open) {
  if (box.classList.contains("menu")) return;
  if (box.classList.contains("show")) { box.classList.remove("show"); open(); } else toggleActions(box);
}
document.addEventListener("click", e => { if (!e.target.closest(".poster.show")) document.querySelectorAll(".poster.show").forEach(p => p.classList.remove("show", "menu")); });
/** A poster the keyboard can reach: Enter / Space do what a click does (the preview). */
function focusablePoster(box, label) {
  box.tabIndex = 0; box.setAttribute("role", "button"); box.setAttribute("aria-label", label);
  box.addEventListener("keydown", e => { if (e.target === box && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); box.click(); } });
}

/** Save an asset (original file, no re-encoding) or a ZIP with a normal download link (desktop).
 *  On iPhone/iPad (touch) a link to a file ends in the iOS file page with no way back (home-screen app, plain http: no share sheet),
 *  so there the original opens inside p5assets instead (see openPreview: long press → "Zu Fotos hinzufügen"). */
const isTouch = () => matchMedia("(hover: none)").matches;
function downloadUrl(url) {
  const a = h("a", { href: url, download: "", hidden: true });
  document.body.append(a); a.click(); a.remove();
}
const downloadSlot = (it, key, draw) => isTouch() ? openPreview(it, key, draw) : downloadUrl(`/api/download/${it.id}/${key}`);

/** Hover/tap overlay of a poster tile with its actions (series tiles in the detail view, movie posters on the dashboard). */
/** Open the poster builder for a title / tile; null when there is none (a series builder is only there while its detail view is open). */
/** The poster Plex shows right now becomes the Kometa asset of an empty tile (nothing is sent back to Plex). */
async function takePlexPoster(it, key, draw) {
  const k = it.id + "|" + key;
  busyTile(k, true);
  try {
    const res = await api(`/items/${it.id}/${key}/plex-import`, { json: {} });
    undoToast(T("Aus Plex übernommen ✓"), res, draw); S.rain.add(k); draw(res.item);
  } catch (e) { toast(e.message, "bad"); } finally { busyTile(k, false); }
}
function builderOpener(it, key, draw, extra) {
  if (extra && extra.build) return extra.build;
  if (it.type === "movie") return () => openMovieBuilder(it, draw);
  if (it.type === "show" && S.seriesBuild && S.seriesBuildItem === it.id) return () => S.seriesBuild(key);
  return null;
}
function slotActions(it, key, box, draw, extra) {
  const exists = !!(it.slots[key] && it.slots[key].exists);
  const build = builderOpener(it, key, draw);
  const pick = () => pickFiles(files => uploadSlot(it, key, files, draw), false);
  const del = async () => { if (confirm(T("{0} wirklich löschen?", slotLabel(key, it.type)))) { const r = await api(`/items/${it.id}/${key}`, { method: "DELETE" }); draw(r.item); undoToast(T("Gelöscht"), r, draw); } };
  const col = extra && extra.collectionBuild ? [T("Collection bauen"), extra.collectionBuild] : null;
  const marked = key in (it.watch || {}), fresh = (it.watch || {})[key] || 0;
  const later = [marked ? T("Nicht mehr suchen") : T("Später suchen"), async () => {
    try { const r = await api(`/items/${it.id}/${key}/watch`, { json: { on: !marked } }); toast(marked ? T("Markierung entfernt") : T("Gemerkt: p5assets schaut täglich nach einem besseren Poster"), "ok"); draw(r.item); loadItems().then(renderGrid); }
    catch (e) { toast(e.message, "bad"); }
  }];
  const seeNew = fresh ? [TP(fresh, "Neues Textless-Poster ansehen", "{0} neue Textless-Poster ansehen"), async () => { await api(`/items/${it.id}/${key}/watch/seen`, { json: {} }).catch(() => {}); searchOnline(it, key, draw); }] : null;
  const plex = it.slots[key] && it.slots[key].plex_thumb ? [T("Plex-Poster übernehmen"), () => takePlexPoster(it, key, draw)] : null;
  // [label, action, class, icon]: the entries with an icon are the three buttons of the bar, the others sit behind "⋯"
  return hoverBar(box, exists
    ? [[T("Ersetzen"), pick, "", "replace"], [T("Online suchen"), () => searchOnline(it, key, draw), "", "search"], build ? [T("Bauen"), build, "", "build"] : null,
       seeNew, col, [T("Herunterladen"), () => downloadSlot(it, key, draw)], later,
       it.type === "show" ? [T("Auf alle …"), () => openApplyAll(it, key, draw)] : null, [T("Löschen"), del, "danger"]]
    : [[T("Hochladen"), pick, "", "upload"], [T("Online suchen"), () => searchOnline(it, key, draw), "", "search"], build ? [T("Bauen"), build, "", "build"] : null, seeNew, plex, col, later]);
}
/** The hover bar of a poster: up to three icon buttons at the bottom edge (the picture stays visible) and "⋯" with the other actions as a small menu. */
function hoverBar(box, list) {
  list = list.filter(Boolean);
  const primary = list.filter(x => x[3]), more = list.filter(x => !x[3]);
  const run = fn => e => { e.stopPropagation(); box.classList.remove("show", "menu"); fn(); };
  const menu = h("div", { class: "ovmenu", hidden: true }, more.map(([label, fn, cls = ""]) => h("button", { class: "ov-btn " + cls, onclick: run(fn) }, label)));
  const toggle = e => { e.stopPropagation(); if (!menu.isConnected) box.append(menu); menu.hidden = !menu.hidden; box.classList.toggle("menu", !menu.hidden); };       // the menu sits on the poster itself (not in the bar), so it can use its whole height
  const bar = h("div", { class: "hover bar" },
    h("div", { class: "ovrow" }, primary.map(([label, fn, cls = "", ic]) => h("button", { class: "ovi " + cls, type: "button", title: label, "aria-label": label, onclick: run(fn) }, icon(ic, 18))),
      more.length ? h("button", { class: "ovi", type: "button", title: T("Mehr"), "aria-label": T("Mehr"), "aria-haspopup": "true", onclick: toggle }, "⋯") : null));
  if (more.length) {
    box._p5menu = menu;                                                // the current menu of this poster (the bar is rebuilt on every change, the listener is added once)
    if (!box._p5leave) { box._p5leave = true; box.addEventListener("mouseleave", () => { if (box._p5menu) box._p5menu.hidden = true; box.classList.remove("menu"); }); }
  }
  return bar;
}

/** Size the poster of a preview window from the room that is really left (window height, header, the note under the picture; width minus the side column),
 *  not from guessed constants: iPad portrait and landscape, phones, Safari bars. Runs again when the screen turns or changes size. */
function fitLightbox(wrap) {
  const box = wrap.querySelector(".lbox"), body = wrap.querySelector(".lbbody"), head = wrap.querySelector(".lbhead"), lim = wrap.querySelector(".limg"), side = wrap.querySelector(".lside");
  const img = lim && lim.querySelector("img");
  if (!box || !body || !head || !img) return;
  const fit = () => {
    if (!wrap.isConnected) { window.removeEventListener("resize", fit); window.removeEventListener("orientationchange", fit); if (window.visualViewport) window.visualViewport.removeEventListener("resize", fit); return; }
    img.style.maxHeight = ""; img.style.maxWidth = "";
    const cs = getComputedStyle(body), pv = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), ph = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const boxH = Math.min(parseFloat(getComputedStyle(box).maxHeight) || Infinity, window.visualViewport ? window.visualViewport.height : window.innerHeight);
    const stacked = cs.flexDirection === "column";
    let availH = boxH - head.offsetHeight - pv - (lim.offsetHeight - img.offsetHeight) - 4;
    if (stacked) availH = Math.max(180, availH * 0.55);            // phone upright: the details need room below the poster
    let availW = body.clientWidth - ph;
    if (!stacked && side) availW -= 24 + Math.min(320, availW * 0.45);      // the side column keeps about 320 px (or 45 %)
    img.style.maxHeight = Math.max(120, Math.floor(availH)) + "px"; img.style.maxWidth = Math.max(100, Math.floor(availW)) + "px";
  };
  fit(); requestAnimationFrame(fit);
  img.addEventListener("load", fit);
  window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);
}

/** Enlarged view of a poster (always the original file) with its details and the actions. Works for empty slots too
 *  (Plex preview or a placeholder, with "Ersetzen" / "Online suchen"). */
function openPreview(it, key, draw) {
  const sl = it.slots[key] || {}, exists = !!sl.exists;
  const src = exists ? `/api/asset/${it.id}/${key}?v=${sl.ver || sl.mtime}` : sl.plex_thumb ? `/api/season-thumb/${it.id}/${key}` : "";
  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(2) + T(" MB") : Math.round(b / 1024) + T(" KB");
  const res = h("dd", {}, "…");
  const rows = [
    [T("Titel"), it.title + (it.year ? ` (${it.year})` : "")],
    [T("Slot"), slotLabel(key, it.type)],
    ...(releaseRows(it) ? [[T("Erscheint"), releaseRows(it)]] : []),
    ...(key !== "poster" && it.type === "show" && it.release && it.release.seasons && isFuture(it.release.seasons[seasonNum(key)]) ? [[T("Streaming"), T("ab {0}", fmtDay(it.release.seasons[seasonNum(key)]))]] : []),
    [T("Kometa-Ordner"), it.folder || "—"],
    ...((it.mirror_folders || []).length ? [[T("Zusätzlich gespeichert in"), it.mirror_folders.join(", ")]] : []),
    ...(exists ? [
      [T("Datei"), sl.file],
      ...((sl.mirrors || []).length ? [[T("Kopie in"), sl.mirrors.join(", ")]] : []),
      [T("Größe"), fmtSize(sl.size)],
      [T("Geändert"), new Date(sl.mtime * 1000).toLocaleString(LOCALE)],
      [T("Format"), (sl.file.split(".").pop() || "").toUpperCase()]] : [[T("Datei"), T("noch kein Kometa-Asset vorhanden")]]),
  ];
  if ((it.dupes || []).length) rows.push([T("Hinweis"), T("Ordnername auch an anderer Stelle gefunden (wird nicht genutzt): {0}", it.dupes.join(", "))]);
  const touch = matchMedia("(hover: none)").matches;
  // arrow keys / ‹ › flip through the posters of the movies on the start page (not while another window is open underneath)
  const flip = key === "poster" && S.view === "dash" && it.type === "movie" && !document.querySelector(".modalwrap, .scrim") ? S.items.filter(x => x.type === "movie") : [];
  const at = flip.findIndex(x => x.id === it.id), nb = flip.length > 1 && at >= 0;
  const go = d => {
    const next = flip[(at + d + flip.length) % flip.length];
    close();
    openPreview(next, "poster", x => { const i = S.items.findIndex(y => y.id === x.id); if (i >= 0) S.items[i] = x; renderGrid(); api("/status").then(r => { S.st.summary = r; updateHero(); }); });
  };
  const img = src ? h("img", { src, alt: "", onload: e => { res.textContent = T("{0} × {1} px{2}", e.target.naturalWidth, e.target.naturalHeight, exists ? "" : T(" (Plex-Vorschau)")); } })
    : h("div", { class: "noimg" }, h("b", {}, "＋"), T("kein Bild"));
  const pick = () => pickFiles(files => { close(); uploadSlot(it, key, files, draw); }, false);
  const metaBox = h("div");
  const renderMeta = () => fill(metaBox, metaGroups(it, () => editLinks(it, renderMeta)));     // links can be added here too (movies have no drawer)
  renderMeta();
  const wrap = h("div", { class: "modalwrap lightbox", onclick: e => { if (e.target === wrap) close(); } },
    h("div", { class: "lbox" },
     h("header", { class: "lbhead" }, h("h2", { class: "grow" }, T("Vorschau")),
      nb ? [h("button", { class: "btn ghost sm", "aria-label": T("Voriges Poster"), title: T("Voriges Poster (←)"), onclick: () => go(-1) }, "‹"),
        h("button", { class: "btn ghost sm", "aria-label": T("Nächstes Poster"), title: T("Nächstes Poster (→)"), onclick: () => go(1) }, "›")] : null,
      h("button", { class: "btn ghost sm", "aria-label": T("Schließen"), onclick: () => close() }, "✕")),     // the one close button: same place on desktop and phone
     h("div", { class: "lbbody" }, h("div", { class: "limg" }, img,
        touch && exists ? h("div", { class: "hint", style: "text-align:center" }, T("Bild lange drücken → „Zu Fotos hinzufügen“ (Originalqualität)")) : null),
      h("div", { class: "lside" },
        metaBox,
        it.type === "movie" ? collectionBoxes(it, close) : null,
        (it.mirror_folders || []).length ? h("div", { style: "margin-top:8px" }, h("span", { class: "tag ok", title: T("Coming-Soon-Platzhalter: Poster werden auch im echten Film-Ordner abgelegt") }, T("Coming Soon gespiegelt"))) : null,
        h("dl", {}, rows.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]), src ? [h("dt", {}, T("Auflösung")), res] : null),
        h("div", { class: "row wrap", style: "margin-top:20px" },
          it.folder ? h("button", { class: "btn sm primary", onclick: pick }, exists ? T("Ersetzen") : T("Hochladen")) : null,
          draw && it.folder && !exists && sl.plex_thumb ? h("button", { class: "btn sm", onclick: () => { close(); takePlexPoster(it, key, draw); } }, T("Plex-Poster übernehmen")) : null,
          draw && it.folder ? h("button", { class: "btn sm", onclick: () => { close(); searchOnline(it, key, draw); } }, T("Online suchen")) : null,
          draw && it.folder && builderOpener(it, key, draw) ? h("button", { class: "btn sm", title: T("Poster selbst bauen: textloses Poster, Logo oder Titel und Staffeltext"), onclick: () => { const b = builderOpener(it, key, draw); close(); b(); } }, icon("build", 14), T("Bauen")) : null,
          exists && !touch ? h("button", { class: "btn sm", onclick: () => downloadSlot(it, key) }, icon("download", 14), T("Herunterladen")) : null,
          draw && exists && it.type === "show" ? h("button", { class: "btn sm", onclick: () => { close(); openApplyAll(it, key, draw); } }, T("Auf alle …")) : null,
          draw && exists ? h("button", { class: "btn sm danger", onclick: async () => {
            if (!confirm(T("{0} wirklich löschen?", slotLabel(key, it.type)))) return;
            close(); const r = await api(`/items/${it.id}/${key}`, { method: "DELETE" }); draw(r.item); undoToast(T("Gelöscht"), r, draw);
          } }, T("Löschen")) : null),
        !it.folder ? h("div", { class: "status bad" }, T("Für diesen Titel ist kein Ordnername bekannt – Upload nicht möglich.")) : null))));
  const onKey = e => {
    if (e.key === "Escape") close();
    else if (nb && !e.target.closest("input,textarea,select") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); go(e.key === "ArrowLeft" ? -1 : 1); }
  };
  function close() { wrap.remove(); document.removeEventListener("keydown", onKey); }
  document.addEventListener("keydown", onKey);
  document.body.append(wrap);
  fitLightbox(wrap);
}

/** Save a picture as the poster of a collection; asks before it creates the folder. Returns the new state of the poster, or null (cancelled). */
async function saveCollectionPoster(cid, title, send) {
  let r;
  try { r = await send(false); }
  catch (e) {
    if (!(e.status === 409 && e.data && e.data.needs_folder)) throw e;
    if (!confirm(T("Der Ordner „{0}“ existiert noch nicht im Collection-Ordner. Jetzt anlegen?", e.data.needs_folder))) return null;
    r = await send(true);
  }
  S.rain.add("colposter|" + cid);
  undoToast(T("Collection-Poster gespeichert ✓"), r, () => {});
  return r.poster;
}
const uploadCollectionPoster = (cid, title, file, origin) => saveCollectionPoster(cid, title, create => {
  const fd = new FormData(); fd.append("file", file, file.name);
  return api(`/collection-poster?id=${encodeURIComponent(cid)}${create ? "&create=true" : ""}${origin ? "&origin=" + encodeURIComponent(origin) : ""}`, { method: "POST", body: fd });
});
const collectionPosterFromUrl = (cid, title, url) => saveCollectionPoster(cid, title, create => api("/collection-poster/url", { json: { id: cid, url, create } }));
/** Pick a picture file; a single image becomes the poster of the collection. */
function chooseCollectionPoster(cid, title, done) {
  pickFiles(async files => {
    const imgs = files.filter(f => IMG_EXT.test(f.path) || isImageFile(f.file));
    try {
      if (imgs.length === 1 && files.length === 1) { const p = await uploadCollectionPoster(cid, title, imgs[0].file); if (p) done(p); }
      else importFiles(files, null, () => done(null), null, null, { collection: cid });
    } catch (e) { toast(e.message, "bad"); }
  }, false);
}
/** "Search in": the collection's own posters plus the posters of its films (textless ones are often filed there). First scope = the slot the search starts with. */
function collectionScopes(cid, members, slot = "poster") {
  return [{ key: slot, label: T("Collection"), path: `/collection-search?id=${encodeURIComponent(cid)}` },
    ...members.slice(0, 8).map(m => ({ key: "film:" + m.id, label: m.title, path: `/items/${m.id}/poster/search` }))];
}
/** Enlarged view of a collection poster, like the one of a film: details and the same actions. */
function openCollectionPreview(g, change) {
  const p = g.poster, cid = g.id, touch = isTouch();
  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(2) + T(" MB") : Math.round(b / 1024) + T(" KB");
  const res = h("dd", {}, "…");
  const rows = [[T("Titel"), g.title], [T("Slot"), T("Collection-Poster")], [T("Kometa-Ordner"), p.dir || "—"],
    [T("Datei"), p.file || "—"], [T("Größe"), fmtSize(p.size || 0)], [T("Geändert"), new Date((p.mtime || 0) * 1000).toLocaleString(LOCALE)], [T("Format"), ((p.file || "").split(".").pop() || "").toUpperCase()]];
  const wrap = h("div", { class: "modalwrap lightbox", onclick: e => { if (e.target === wrap) close(); } },
    h("div", { class: "lbox" },
      h("header", { class: "lbhead" }, h("h2", { class: "grow" }, T("Vorschau")), h("button", { class: "btn ghost sm", "aria-label": T("Schließen"), onclick: () => close() }, "✕")),
      h("div", { class: "lbbody" },
        h("div", { class: "limg" }, h("img", { alt: "", src: `/api/collection-poster?id=${encodeURIComponent(cid)}&v=${p.v}`, onload: e => { res.textContent = T("{0} × {1} px{2}", e.target.naturalWidth, e.target.naturalHeight, ""); } }),
          touch ? h("div", { class: "hint", style: "text-align:center" }, T("Bild lange drücken → „Zu Fotos hinzufügen“ (Originalqualität)")) : null),
        h("div", { class: "lside" },
          h("dl", {}, rows.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]), [h("dt", {}, T("Auflösung")), res]),
          h("div", { class: "row wrap", style: "margin-top:20px" }, ...collectionButtons(g, change, close))))));
  function close() { wrap.remove(); document.removeEventListener("keydown", onKey); }
  const onKey = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  document.body.append(wrap);
  fitLightbox(wrap);
}
/** The actions of a collection poster as button descriptors, shared by the hover menu and the preview (same order as on every tile). */
function collectionActionList(g, change) {
  const p = g.poster, exists = !!(p && p.exists), cid = g.id;
  const members = g.members.map(m => ({ id: m.id, title: m.title }));
  const pseudo = { type: "collection", id: cid, title: g.title, kind: g.kind, first: members[0] };
  const pick = () => chooseCollectionPoster(cid, g.title, np => change(np));
  const search = () => searchOnline(g.members[0], "poster", np => change(np), { collection: pseudo, build: () => g.build(), scopes: collectionScopes(cid, members), heading: `${g.title} – ${T("Collection-Poster")}`,
    apply: async img => { const np = await collectionPosterFromUrl(cid, g.title, img.url); if (np) change(np); } });
  const download = () => isTouch() ? openCollectionPreview(g, change) : downloadUrl(`/api/collection-poster?id=${encodeURIComponent(cid)}&download=true`);
  const del = async () => {
    if (!confirm(T("{0} wirklich löschen?", T("Collection-Poster")))) return;
    try { const r = await api(`/collection-poster?id=${encodeURIComponent(cid)}`, { method: "DELETE" }); undoToast(T("Gelöscht"), r, null); change({ ...p, exists: false, v: 0 }); } catch (e) { toast(e.message, "bad"); }
  };
  return exists
    ? [[T("Ersetzen"), pick], [T("Vorschau"), () => openCollectionPreview(g, change)], [T("Online suchen"), search], [T("Bauen"), () => g.build()], [T("Herunterladen"), download], [T("Löschen"), del, "danger"]]
    : [[T("Hochladen"), pick], [T("Online suchen"), search], [T("Bauen"), () => g.build()]];
}
/** Buttons for the preview: the first one is the primary action. */
function collectionButtons(g, change, close) {
  return collectionActionList(g, change).filter(([l]) => l !== T("Vorschau")).map(([label, fn, cls], n) =>
    h("button", { class: "btn sm" + (n === 0 ? " primary" : "") + (cls ? " " + cls : ""), onclick: () => { close(); fn(); } }, label));
}
/** The hover menu of a collection poster, like on every other tile. */
function collectionActions(g, box, change, keepPreview) {
  const list = collectionActionList(g, change).filter(([l]) => keepPreview || l !== T("Vorschau")).map(([label, fn, cls = ""]) => [label, fn, cls, ({ [T("Ersetzen")]: "replace", [T("Hochladen")]: "upload", [T("Online suchen")]: "search", [T("Bauen")]: "build" })[label]]);
  const el = hoverBar(box, list);
  el.preview = () => openCollectionPreview(g, change);
  return el;
}
const COLPOSTER_NO_DIR = () => T("Für diese Welt ist kein Collection-Ordner bekannt (Einstellungen → Welten)");

/** A Plex collection: its own poster in front (a dashed card when missing), four of its titles fanned out behind. A click opens the collection; the poster has the usual hover menu, and a dropped picture becomes the collection poster. */
function collectionTile(g) {
  const shown = g.members.filter(m => m.has_poster).concat(g.members.filter(m => !m.has_poster)).slice(0, 4), mid = (shown.length - 1) / 2;
  const front = h("div", { class: "poster colfront" });
  const meta = h("div", { class: "colmeta" });
  g.build = () => openCollection(g.id, { build: true });
  const set = p => {
    if (p) g.poster = p;
    drawFront(); fill(meta, metaPills());
  };
  function drawFront() {
    const p = g.poster;
    front.classList.toggle("empty", !(p && p.exists));
    fill(front, p && p.exists ? h("img", { loading: "lazy", alt: "", draggable: false, src: `/api/collection-poster?id=${encodeURIComponent(g.id)}&v=${p.v}&thumb=1`, onload: e => e.target.classList.add("loaded") })
      : h("div", { class: "ph" }, h("div", {}, h("b", {}, "＋"), p ? T("Collection-Poster fehlt") : T("kein Collection-Ordner"))),
      p ? collectionActions(g, front, set, true) : null);
    if (S.rain.has("colposter|" + g.id)) { S.rain.delete("colposter|" + g.id); front.append(rainEl()); }
  }
  function metaPills() { return g.poster ? h("span", { class: "pill " + (g.poster.exists ? "ok" : "warn"), title: T("Das Poster der Collection selbst (Kometa-Asset im Collection-Ordner)") },
    g.poster.exists ? T("Collection-Poster ✓") : T("Collection-Poster fehlt")) : null; }
  drawFront(); fill(meta, metaPills());
  const fan = h("div", { class: "colfan" }, shown.map((m, i) => h("div", { class: "colp" + (m.has_poster ? "" : " empty"), style: `--o:${(i - mid).toFixed(2)};--z:${Math.round(10 - Math.abs(i - mid) * 2)}`, title: m.title },
    m.has_poster ? h("img", { loading: "lazy", alt: "", src: `/api/thumb/${m.id}/poster?v=${m.v}` }) : h("span", {}, "＋"))), front,
    g.total > shown.length ? h("span", { class: "colmore" }, "+" + (g.total - shown.length)) : null);
  const open = () => openCollection(g.id);
  const card = h("div", { class: "colcard", tabindex: "0", role: "button", "aria-label": g.title, onclick: e => {
      if (g.poster && e.target.closest(".colfront") && matchMedia("(hover: none)").matches && !e.target.closest(".ov-btn")) { toggleActions(front); return; }      // touch: first tap shows the menu
      open(); },
    onkeydown: e => { if ((e.key === "Enter" || e.key === " ") && e.target === card) { e.preventDefault(); open(); } } },
    fan,
    h("div", { class: "colinfo" }, h("div", { class: "colname" }, g.title),
      h("div", { class: "colmeta" }, pl(g.total, g.kind === "show" ? "Serie" : g.kind === "mixed" ? "Titel" : "Film", g.kind === "show" ? "Serien" : g.kind === "mixed" ? "Titel" : "Filme"), " · ",
        h("span", { class: "pill " + (g.with_poster === g.total ? "ok" : "warn") }, g.with_poster === g.total ? T("vollständig ({0})", g.total) : T("{0} von {1} Postern", g.with_poster, g.total))),
      meta));
  makeDropTarget(card, async files => {
    const imgs = files.filter(f => IMG_EXT.test(f.path) || isImageFile(f.file));
    try {
      if (g.poster && imgs.length === 1 && files.length === 1) { const p = await uploadCollectionPoster(g.id, g.title, imgs[0].file); set(p); }
      else importFiles(files, null, () => {}, null, null, { collection: g.id });
    } catch (e) { toast(e.message, "bad"); }
  }, T("Loslassen: Collection-Poster ersetzen"));
  return card;
}

/** The poster of the collection itself as the first tile of its detail view: same look and hover menu as every other tile. */
function collectionPosterCard(data, reload) {
  const p = data.poster, cid = data.id;
  if (!p) return h("div", { class: "card colposter nodir" }, h("div", { class: "poster miss" }, h("div", { class: "ph" }, h("div", {}, h("b", {}, "–"), T("kein Collection-Ordner")))), h("div", { class: "info" }, h("div", { class: "t" }, T("Collection-Poster")), h("div", { class: "s" }, COLPOSTER_NO_DIR())));
  const box = h("div", { class: "poster" + (p.exists ? "" : " miss") }, p.exists
    ? h("img", { loading: "lazy", alt: "", draggable: false, src: `/api/collection-poster?id=${encodeURIComponent(cid)}&v=${p.v}&thumb=1`, onload: e => e.target.classList.add("loaded") })
    : h("div", { class: "ph" }, h("div", {}, h("b", {}, "＋"), T("fehlt"))));
  const g = { ...data, build: () => openCollection(cid, { build: true }) };
  if (S.rain.has("colposter|" + cid)) { S.rain.delete("colposter|" + cid); box.append(rainEl()); }
  const act = collectionActions(g, box, () => reload());
  box.append(act);
  box.onclick = () => { if (isTouch()) { if (p.exists) tapPoster(box, () => act.preview()); else toggleActions(box); } else if (p.exists) act.preview(); };
  focusablePoster(box, `${data.title} - ${T("Collection-Poster")}`);
  const el = h("div", { class: "card colposter" }, box, h("div", { class: "info" }, h("div", { class: "t" }, T("Collection-Poster")), h("div", { class: "s" }, data.title)));
  makeDropTarget(el, async files => {
    const imgs = files.filter(f => IMG_EXT.test(f.path) || isImageFile(f.file));
    try {
      if (imgs.length === 1 && files.length === 1) { if (await uploadCollectionPoster(cid, data.title, imgs[0].file)) reload(); }
      else importFiles(files, null, reload, null, null, { collection: cid });
    } catch (e) { toast(e.message, "bad"); }
  }, T("Loslassen: Collection-Poster ersetzen"));
  return el;
}

/** In the preview of a film: its Plex collections; a click opens the detail view of the collection (all its posters). */
/** The (visible) Plex collections a film belongs to, with the state of their posters. */
async function collectionsOf(it) {
  if (!(it.collections || []).length) return [];
  const r = await api(`/collections?world=${it.world}`);
  return r.collections.filter(g => !g.hidden && g.members.some(m => m.id === it.id));
}
function collectionBoxes(it, close) {
  const box = h("div", { class: "colboxes" });
  collectionsOf(it).then(mine => {
    fill(box, mine.map(g => h("div", { class: "colbox" },
      h("button", { class: "colmain", title: T("Alle Poster dieser Collection ansehen und bearbeiten"), onclick: () => { close(); openCollection(g.id); } },
        h("b", {}, T("Collection: ") + g.title),
        h("span", { class: "pill " + (g.with_poster === g.total ? "ok" : "warn") }, g.with_poster === g.total ? T("vollständig ({0})", g.total) : T("{0} von {1} Postern", g.with_poster, g.total)),
        h("span", { class: "chev", "aria-hidden": "true" }, "›")),
      h("button", { class: "btn sm", title: T("Alle Titel dieser Collection in einem Look bauen"), onclick: () => { close(); openCollection(g.id, { build: true, start: it.id }); } }, icon("build", 14), T("Bauen")))));
  }).catch(() => {});
  return box;
}

/** Detail view of a Plex collection, like the one of a series: one tile per film (replace, upload, delete, preview), upload of a whole set. */
async function openCollection(cid, opts = {}) {
  let data;
  try { data = await api("/collection?id=" + encodeURIComponent(cid)); } catch (e) { toast(e.message, "bad"); return; }
  let colLinks = data.links || [];
  const scrim = h("div", { class: "scrim", onclick: e => { if (e.target === scrim) close(); } });
  const drawer = h("div", { class: "drawer" });
  scrim.append(drawer);
  document.body.append(scrim);
  const onKey = e => { if (e.key === "Escape" && !$(".modalwrap")) close(); };
  document.addEventListener("keydown", onKey);
  function close() {
    scrim.remove(); document.removeEventListener("keydown", onKey);
    api("/status").then(r => { S.st.summary = r; updateHero(); });
    loadItems().then(renderGrid);
  }
  const verOf = (d, key) => key === "__col" ? d.poster && d.poster.v : ((d.members.find(m => m.id === key) || {}).slots || {}).poster?.ver;
  // changed = tiles that were just saved: wait until the server shows their new version (never draw the old picture again)
  const reload = async (changed = []) => {
    changed = Array.isArray(changed) ? changed.filter(k => typeof k === "string") : [];
    const was = Object.fromEntries(changed.map(k => [k, verOf(data, k)]));
    try {
      for (let n = 0; n < 5; n++) {
        data = await api("/collection?id=" + encodeURIComponent(cid));
        colLinks = data.links || [];
        if (changed.every(k => verOf(data, k) !== was[k])) break;
        await new Promise(r => setTimeout(r, 400));
      }
      draw();
    } catch { close(); }
  };
  const startBuilder = start => openCollectionBuilder({ data, drawer, close, start, back: keys => matrixSwap(() => reload(Array.isArray(keys) ? keys : [])) });
  let refreshStatus = () => {};
  const onChange = it => { const k = data.members.findIndex(x => x.id === it.id); if (k >= 0) data.members[k] = it; refreshStatus(); };
  function draw() {
    const total = data.members.length;
    const world = itemWorld({ world: data.world });
    const group = (label, tags) => h("div", { class: "mg" }, h("span", { class: "mgl" }, label), h("div", { class: "mgt" }, tags));
    const statusCount = h("span", {});
    const updateStatus = () => {
      const missing = data.members.filter(m => !(m.slots.poster && m.slots.poster.exists)).length + (data.poster && !data.poster.exists ? 1 : 0);
      statusCount.className = "tag " + (missing ? "bad" : "ok");
      statusCount.textContent = missing ? TP(missing, "{0} Kachel fehlt", "{0} Kacheln fehlen") : T("vollständig");
    };
    updateStatus(); refreshStatus = updateStatus;
    const ctx = { type: "collection", id: cid, title: data.title, links: colLinks };
    let srcEl = sourceGroup({ ...ctx, links: colLinks, sources: [T("Plex")] }, () => editLinks(ctx, renderSources));
    const renderSources = it => {
      if (it && it.links) colLinks = it.links;
      const next = sourceGroup({ ...ctx, links: colLinks, sources: [T("Plex")] }, () => editLinks(ctx, renderSources));
      srcEl.replaceWith(next); srcEl = next;
    };
    const meta = h("div", { class: "metagroups" },
      world && cfg().worlds.length > 1 ? group(T("Welt"), h("span", { class: "tag", style: `color:${worldColor(world)};border-color:${worldColor(world)}` }, world.name)) : null,
      srcEl,
      group(T("Status"), [
        statusCount,
        data.poster ? h("span", { class: "tag " + (data.poster.exists ? "ok" : "warn"), title: T("Das Poster der Collection selbst (Kometa-Asset im Collection-Ordner)") },
          data.poster.exists ? T("Collection-Poster ✓") : T("Collection-Poster fehlt")) : null]));
    const pseudo = { type: "collection", id: cid, title: data.title, kind: data.kind, first: data.members[0] };
    fill(drawer,
      h("header", {}, h("button", { class: "btn ghost", "aria-label": T("Schließen"), onclick: close }, "✕"),
        h("div", { class: "grow" }, h("h2", {}, data.title), h("div", { class: "hint", style: "margin:2px 0" }, T("Plex-Collection")), meta)),
      h("div", { class: "body" },
        h("p", { class: "hint", style: "margin-top:0" }, T("Poster auf eine Kachel ziehen oder anklicken, um es zu ersetzen. Mehrere Dateien, Ordner oder eine ZIP lassen sich über „Set hochladen“ den Titeln zuordnen.")),
        h("div", { class: "row wrap", style: "margin-bottom:16px" },
          h("button", { class: "btn sm primary", title: T("Ordner oder ZIP mit den Postern dieser Collection"), onclick: () => pickFiles(f => importFiles(f, null, reload, null, null, { collection: cid }), true) }, icon("upload", 14), T("Set hochladen")),
          h("button", { class: "btn sm", title: T("ThePosterDB durchsuchen: dort ein Set herunterladen und hier ablegen"), onclick: () => openPosterDbSet(pseudo, reload) }, icon("search", 14), T("ThePosterDB")),
          h("button", { class: "btn sm", title: T("MediUX-Collection-Set-Link einfügen: Collection-Poster und die Poster der enthaltenen Titel"), onclick: () => openCollectionMediux(data, reload) }, icon("search", 14), T("MediUX")),
          h("button", { class: "btn sm", title: T("Alle Titel dieser Collection in einem Look bauen"), onclick: () => startBuilder() }, icon("build", 14), T("Bauen")),
          h("button", { class: "btn sm", title: T("Diese Collection nicht mehr anzeigen (z. B. eine Sammel-Collection, die keine Reihe ist). Wieder einblenden: Einstellungen → Bibliotheken"),
            onclick: async () => { try { await api("/collections/hidden", { json: { id: cid, hidden: true, title: data.title, count: total } }); S.st.config.hidden_collections = [...(S.st.config.hidden_collections || []), { id: cid, title: data.title, count: total }]; toast(T("Collection ausgeblendet"), "ok"); close(); } catch (e) { toast(e.message, "bad"); } } }, T("Ausblenden"))),
        h("div", { class: "grid colgrid" }, [collectionPosterCard(data, reload), ...data.members.map(m => card(m, onChange, { collectionBuild: () => startBuilder(m.id) }))])));
  }
  draw();
  if (opts.build) startBuilder(opts.start);
}

/** MediUX for a collection: a Collection Set carries the collection poster and one poster per movie. */
function openCollectionMediux(data, reload) {
  const ctx = { type: "collection", id: data.id, title: data.title, kind: data.kind, world: data.world };
  const m = modal(T("MediUX – Collection „{0}“", data.title), mediuxPanel(ctx, null, reload, () => m.close()));
}

/** Use one existing asset for many tiles of the title at once (e.g. poster -> Season00 … Season50), named Kometa-conform. */
function openApplyAll(it, key, draw) {
  const opt = { range: "known", poster: key !== "poster", specials: true, overwrite: false, limit: 10 };
  const label = slotLabel(key, it.type);
  const compute = () => {
    let list = opt.range === "known" ? Object.keys(it.slots) : ["poster", ...Array.from({ length: opt.limit + 1 }, (_, n) => "season-" + n)];
    list = list.filter(t => t !== key && (opt.poster || t !== "poster") && (opt.specials || t !== "season-0"));
    const overwritten = list.filter(t => it.slots[t] && it.slots[t].exists);
    const targets = opt.overwrite ? list : list.filter(t => !(it.slots[t] && it.slots[t].exists));
    return { targets, overwritten: opt.overwrite ? overwritten : [] };
  };
  const summary = h("div", { class: "status", style: "font-size:14px" });
  const go = h("button", { class: "btn primary" }, T("Anwenden"));
  const refresh = () => {
    allSub.textContent = T("Poster und Season00 – Season{0}, auch für Staffeln, die es noch nicht gibt", String(opt.limit).padStart(2, "0"));
    const { targets, overwritten } = compute();
    summary.className = "status" + (targets.length ? " ok" : "");
    summary.textContent = targets.length
      ? TP(targets.length, "Eine Kachel wird mit „{1}“ gefüllt{2}.", "{0} Kacheln werden mit „{1}“ gefüllt{2}.", label, overwritten.length ? T(", davon {0} überschrieben", overwritten.length) : "")
      : T("Keine Kachel zu füllen – passe die Auswahl an.");
    go.disabled = !targets.length;
  };
  const radio = (name, value, text, sub, checked, onPick) => h("label", { class: "opt" },
    h("input", { type: "radio", name, checked, onchange: () => { onPick(value); refresh(); } }), h("div", {}, text, sub ? h("small", {}, sub) : null));
  const check = (text, sub, checked, onPick) => h("label", { class: "opt" },
    h("input", { type: "checkbox", checked, onchange: e => { onPick(e.target.checked); refresh(); } }), h("div", {}, text, sub ? h("small", {}, sub) : null));
  const known = Object.keys(it.slots).filter(t => t !== key).length;
  // "all tiles up to Season [n]": a labelled number field with no practical cap (long-running shows go past 60)
  const allSub = h("small", {});
  const allRadio = h("input", { type: "radio", name: "range", checked: opt.range === "all", onchange: () => { opt.range = "all"; refresh(); } });
  const limitInput = h("input", { type: "number", class: "numfld", min: 0, max: SEASON_MAX, value: opt.limit, title: T("Höchste Staffelnummer (0 – {0})", SEASON_MAX),
    "aria-label": T("Alle Kacheln bis Season"),
    oninput: e => { const v = parseInt(e.target.value, 10); opt.limit = Number.isNaN(v) ? 10 : Math.max(0, Math.min(SEASON_MAX, v)); opt.range = "all"; allRadio.checked = true; refresh(); },
    onchange: e => { e.target.value = opt.limit; } });
  const allRow = h("label", { class: "opt" }, allRadio, h("div", {}, T("Alle Kacheln bis Season"), limitInput, allSub));
  const m = modal(T("„{0}“ für {1} auf andere Kacheln anwenden", label, it.title), h("div", {},
    h("div", { class: "row", style: "margin-bottom:6px" },
      h("img", { src: `/api/thumb/${it.id}/${key}?v=${it.slots[key].ver || it.slots[key].mtime}`, alt: "", style: "width:64px;border-radius:6px;border:1px solid var(--line)" }),
      h("div", { class: "hint" }, T("Das Bild wird kopiert und jede Kopie Kometa-konform benannt (poster, Season00, Season01 …). Das Original bleibt unverändert."))),
    h("label", { class: "f" }, T("Welche Kacheln?")),
    radio("range", "known", T("Nur vorhandene Kacheln dieser Serie"), T("{0} (Poster + bekannte Staffeln laut Plex/Sonarr)", pl(known, "weitere Kachel", "weitere Kacheln")), opt.range === "known", v => { opt.range = v; }),
    allRow,
    key !== "poster" ? check(T("Serienposter einbeziehen"), null, opt.poster, v => { opt.poster = v; }) : null,
    check(T("Specials (Season00) einbeziehen"), null, opt.specials, v => { opt.specials = v; }),
    h("label", { class: "f" }, T("Bereits belegte Kacheln")),
    radio("ow", "no", T("Nur leere Kacheln füllen"), T("Vorhandene Bilder bleiben unangetastet"), true, () => { opt.overwrite = false; }),
    radio("ow", "yes", T("Auch belegte Kacheln überschreiben"), null, false, () => { opt.overwrite = true; }),
    h("div", { style: "margin-top:14px" }, summary)),
    [go, h("button", { class: "btn", onclick: () => m.close() }, T("Abbrechen"))]);
  go.onclick = async () => {
    const { targets, overwritten } = compute();
    if (overwritten.length && !confirm(TP(overwritten.length, "Eine bereits belegte Kachel wird überschrieben. Fortfahren?", "{0} bereits belegte Kacheln werden überschrieben. Fortfahren?"))) return;
    try {
      const r = await busy(go, () => api(`/items/${it.id}/copy-all`, { json: { source: key, targets, overwrite: opt.overwrite } }));
      m.close();
      undoToast(T("{0} gesetzt ✓", pl(r.written.length, "Kachel", "Kacheln")), r, draw);
      r.written.forEach(t => S.rain.add(it.id + "|" + t));
      draw(r.item);
    } catch (e) { toast(e.message, "bad"); }
  };
  refresh();
}

async function uploadSlot(it, slot, files, draw, origin) {
  const imgs = files.filter(f => IMG_EXT.test(f.path) || isImageFile(f.file));
  if (imgs.length !== 1 || files.length !== 1) return importFiles(files, it.id, draw);
  const fd = new FormData(); fd.append("file", imgs[0].file, imgs[0].file.name);
  const key = it.id + "|" + slot;
  busyTile(key, true);
  try {
    const r = await api(`/items/${it.id}/${slot}/upload${origin ? "?origin=" + encodeURIComponent(origin) : ""}`, { method: "POST", body: fd });
    undoToast(T("Ersetzt ✓"), r, draw);
    S.rain.add(key);
    draw(r.item);
  } catch (e) { toast(e.message, "bad"); } finally { busyTile(key, false); }
}

function modal(title, body, footer) {
  // stack above whatever is already open (the poster preview is a .lightbox at z-index 80)
  const top = Math.max(60, ...[...document.querySelectorAll(".modalwrap")].map(el => parseInt(getComputedStyle(el).zIndex, 10) || 0));
  const wrap = h("div", { class: "modalwrap", style: `z-index:${top + 1}`, onclick: e => { if (e.target === wrap) close(); } });
  const onKey = e => { if (e.key === "Escape" && !e.defaultPrevented && [...document.querySelectorAll(".modalwrap")].pop() === wrap) { e.preventDefault(); close(); } };
  const close = () => { document.removeEventListener("keydown", onKey); wrap.remove(); };
  document.addEventListener("keydown", onKey);
  wrap.append(h("div", { class: "modal" }, h("header", {}, h("h2", { class: "grow" }, title), h("button", { class: "btn ghost sm", onclick: close }, "✕")),
    h("div", { class: "body" }, body), footer ? h("footer", {}, footer) : null));
  document.body.append(wrap);
  return { close, el: wrap };
}

/** Links to the pages of a title on TMDb, TVDB and fanart.tv (opened by a click only). Only what the numbers allow; without a number TMDb / TVDB get a search link. */
function siteLinks(it, slot, tmdbOverride) {
  const ids = it.ids || {}, tmdb = tmdbOverride || it.tmdb_id || ids.tmdb, tvdb = ids.tvdb, movie = it.type === "movie", enc = encodeURIComponent;
  const n = slot && slot !== "poster" && /^season-\d+$/.test(slot) ? seasonNum(slot) : null;
  const out = [];
  out.push(["TMDb", tmdb ? `https://www.themoviedb.org/${movie ? "movie" : "tv"}/${tmdb}${n != null && !movie ? "/season/" + n : ""}/images/posters` : `https://www.themoviedb.org/search?query=${enc(it.title)}`]);
  out.push(["TVDB", tvdb ? `https://thetvdb.com/dereferrer/${movie ? "movie" : "series"}/${tvdb}` : `https://thetvdb.com/search?query=${enc(it.title)}`]);
  if (movie ? tmdb : tvdb) out.push(["fanart.tv", `https://fanart.tv/${movie ? "movie/" + tmdb : "series/" + tvdb}`]);
  return out;
}
const siteLink = ([text, href]) => h("a", { href, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer" }, text + " ↗");

async function searchOnline(it, slot, draw, opts = {}) {      // opts.pick(img): choose an image for something else (the poster builder) instead of saving it
  const body = h("div", {}, h("div", { class: "empty" }, h("span", { class: "spin" }), T(" Suche bei TMDb, TVDB und fanart.tv …")));
  const m = modal(opts.heading || `${opts.title ? opts.title + " – " : ""}${it.title} – ${slotLabel(slot, it.type)}`, body);
  // no luck with the search: build the poster instead (not while choosing a background inside the builder)
  const buildOpen = opts.pick ? null : opts.build ? opts.build : it.type === "movie" ? () => openMovieBuilder(it, draw) : S.seriesBuild && S.seriesBuildItem === it.id ? () => S.seriesBuild(slot) : null;
  const buildBtn = (cls, label) => buildOpen ? h("button", { class: cls, type: "button", title: T("Poster selbst bauen: textloses Poster, Logo oder Titel und Staffeltext"), onclick: () => { m.close(); buildOpen(); } },
    icon("build", 14), label) : null;
  const canWatch = !opts.pick && !opts.apply && !opts.collection && it.watch !== undefined;
  const watchBtn = canWatch ? h("button", { class: "btn sm", type: "button", title: T("p5assets schaut täglich nach einem besseren Poster (z. B. Textless) und meldet neue Treffer. Nichts wird von selbst übernommen."), onclick: async e => {
    const on = !(slot in (it.watch || {}));
    try { const r = await busy(e.currentTarget, () => api(`/items/${it.id}/${slot}/watch`, { json: { on } })); it.watch = r.item.watch; e.currentTarget.textContent = slot in it.watch ? T("Nicht mehr suchen") : T("Später suchen"); if (draw) draw(r.item); loadItems().then(renderGrid); toast(on ? T("Gemerkt: p5assets schaut täglich nach einem besseren Poster") : T("Markierung entfernt"), "ok"); }
    catch (err) { toast(err.message, "bad"); }
  } }, slot in (it.watch || {}) ? T("Nicht mehr suchen") : T("Später suchen")) : null;
  const buildRow = buildOpen || watchBtn ? h("div", { class: "row buildrow" }, h("span", { class: "grow" }), watchBtn, buildOpen ? buildBtn("btn sm", T("Bauen")) : null) : null;
  const byCode = Object.fromEntries(S.langs.map(l => [l.code, l]));
  const langTitle = code => { const l = byCode[code]; const name = !l ? code : code === "xx" ? T("Textless (No Text)") : l.native && l.native !== l.name ? `${l.name} (${l.native})` : l.name; return `${code} • ${name}`; };
  // links to the sites themselves, right under the tabs (not for collections: they have no page like that)
  const siteRow = opts.collection ? null : h("div", { class: "sitelinks" });
  const paintSites = tmdb => fill(siteRow, h("span", { class: "hint", style: "margin:0" }, T("Auf der Webseite ansehen:")), siteLinks(it, slot, tmdb).map(siteLink));
  if (siteRow) {
    paintSites();
    if (!it.tmdb_id && !(it.ids || {}).tmdb && it.id) api(`/items/${it.id}/tmdb-id`).then(r => { if (r.id) paintSites(r.id); }).catch(() => {});
  }
  try {
    // Several posters can be searched at once (the poster builder: textless posters of a series are often filed under the series poster)
    const scopes = opts.scopes && opts.scopes.length > 1 ? opts.scopes : null, cache = {}, done = {};
    const load = key => cache[key] ||= api((scopes && scopes.find(x => x.key === key) || {}).path || (opts.searchPath && key === slot ? opts.searchPath : `/items/${it.id}/${key}/search`)).then(res => (done[key] = res));
    const chosen = new Set([slot, ...(scopes && scopes.some(x => x.key === "poster") ? ["poster"] : [])]);
    const loadSafe = key => load(key).catch(e => { toast(e.message, "bad"); done[key] = { images: [], providers: first.providers, languages: [] }; });
    const first = await load(slot);
    await Promise.all([...chosen].map(loadSafe));
    const short = k => { const sc = scopes && scopes.find(x => x.key === k); return sc && sc.path ? sc.label : k === "poster" ? T("Serie") : seasonNum(k) === 0 ? T("Specials") : "S" + seasonNum(k); };
    function merge() {                                    // the results of all chosen posters as one (same shape as a single search)
      const seen = new Set(), images = [];
      for (const k of chosen) for (const i of (done[k] ? done[k].images : [])) if (!seen.has(i.url)) { seen.add(i.url); images.push({ ...i, scope: k }); }
      const providers = first.providers.map(pv => {
        const all = [...chosen].filter(k => done[k]).map(k => done[k].providers.find(x => x.name === pv.name)).filter(Boolean);
        const err = all.find(x => x.state === "error"), ok = all.some(x => x.state === "ok");
        return { ...pv, state: ok ? "ok" : err ? "error" : pv.state, error: err ? err.error : pv.error, count: images.filter(i => i.source === pv.name).length };
      });
      return { images, providers, languages: first.languages };
    }
    // The poster builder has more sources for backgrounds than posters: backdrops, episode pictures, season pictures, cast photos, cut-out figures, Plex
    let r = merge(), tab = "*", kind = "poster";
    const kindRes = {}, kindLoading = new Set(), EMPTY = { images: [], providers: [], languages: [], flat: true };
    const KINDS = !opts.pick ? [] : [["poster", T("Poster")], ["backdrop", T("Backdrops")],
      ...(it.type === "show" ? [["stills", T("Episodenbilder")], ["seasonart", T("Staffelbilder")]] : [])];
    const HINTS = { backdrop: T("Backdrops gehören zur ganzen Serie bzw. zum ganzen Film, nicht zu einer Staffel. Du wählst danach den Bildausschnitt."),
      stills: T("Bilder aus den Folgen. Bei einer Staffel nur ihre Folgen, beim Serienposter alle Staffeln."),
      seasonart: T("Bilder, die fanart.tv und TheTVDB einer Staffel zuordnen.") };
    const kindBar = opts.pick ? h("div", { class: "tabs scopes" }) : null;
    async function setKind(k) {
      kind = k; tab = "*";
      if (k !== "poster" && !kindRes[k]) {
        kindLoading.add(k); render();
        try { kindRes[k] = await api(`/items/${it.id}/sources/${k}?slot=${encodeURIComponent(slot)}`); } catch (e) { toast(e.message, "bad"); }
        kindLoading.delete(k);
      }
      render();
    }
    const src = u => u.startsWith("http") ? "/api/proxy?url=" + encodeURIComponent(u) : u;
    const scopeBar = h("div", { class: "tabs scopes" }), tabs = h("div", { class: "tabs" }), content = h("div");
    const pick = img => {
      const p = h("div", { class: "pick", title: T("Übernehmen"), onclick: async () => {
        if (opts.pick) { opts.pick(img); m.close(); return; }
        if (opts.apply) { p.classList.add("busy"); try { await opts.apply(img); m.close(); } catch (e) { p.classList.remove("busy"); toast(e.message, "bad"); } return; }      // e.g. the poster of a collection
        p.classList.add("busy");
        try { const res = await api(`/items/${it.id}/${slot}/url`, { json: { url: img.url } }); undoToast(T("Übernommen ✓"), res, draw); m.close(); S.rain.add(it.id + "|" + slot); draw(res.item); }
        catch (e) { p.classList.remove("busy"); toast(e.message, "bad"); }
      } }, h("img", { loading: "lazy", src: src(img.preview || img.url) }),
        h("span", {}, kind === "poster" ? img.source + (chosen.size > 1 ? " · " + short(img.scope) : "") : img.label || img.source, img.width ? h("b", {}, `${img.width}×${img.height}`) : ""));
      return p;
    };
    async function toggleScope(keys) {
      const next = new Set(keys);
      if (!next.size) return;
      chosen.clear(); next.forEach(k => chosen.add(k)); render();
      await Promise.all(keys.map(loadSafe)); render();
    }
    function render() {
      r = kind === "poster" ? merge() : kindRes[kind] || EMPTY;
      if (kindBar) fill(kindBar, h("span", { class: "hint", style: "margin:0 4px 0 0;align-self:center" }, T("Quelle")),
        KINDS.map(([k, label]) => h("button", { class: "tab" + (kind === k ? " on" : ""), type: "button", onclick: () => setKind(k) }, label, kindLoading.has(k) ? h("span", { class: "spin" }) : null)));
      if (scopes && kind === "poster") {
        const loading = k => chosen.has(k) && !done[k];
        const allOn = scopes.every(x => chosen.has(x.key));
        fill(scopeBar, h("span", { class: "hint", style: "margin:0 4px 0 0;align-self:center" }, T("Suchen in")),
          scopes.map(x => h("button", { class: "tab" + (chosen.has(x.key) ? " on" : ""), type: "button", onclick: () => { const n = new Set(chosen); n.has(x.key) ? n.delete(x.key) : n.add(x.key); toggleScope([...n]); } },
            x.label, loading(x.key) ? h("span", { class: "spin" }) : null)),
          h("button", { class: "tab" + (allOn ? " on" : ""), type: "button", onclick: () => toggleScope(allOn ? [slot, ...(scopes.some(x => x.key === "poster") && slot !== "poster" ? ["poster"] : [])] : scopes.map(x => x.key)) }, T("Alle")));
      } else if (scopes) fill(scopeBar);
      scopeBar.hidden = !(scopes && kind === "poster");
      fill(tabs, [{ name: "*", label: T("Alle"), state: "ok", count: r.images.length }, ...r.providers, ...(kind === "poster" ? [...(opts.pick ? [] : [{ name: "Plex", state: "ok", tpdb: true }]), { name: "ThePosterDB", state: "ok", tpdb: true }, { name: "MediUX", state: "ok", tpdb: true }] : [])].map(pv => h("button", {
        class: "tab" + (tab === pv.name ? " on" : "") + (pv.state !== "ok" ? " off" : ""), disabled: pv.state === "nokey",
        title: pv.state === "nokey" ? T("Kein API-Key hinterlegt (Einstellungen → Quellen)") : pv.state === "error" ? pv.error : "",
        onclick: () => { tab = pv.name; render(); } },
        pv.label || pv.name, pv.tpdb ? null : h("small", {}, pv.state === "nokey" ? T("kein Key") : pv.state === "error" ? T("Fehler") : pv.count))));
      if (tab === "Plex") { fill(content, plexPanel(opts.collection || it, slot, draw, () => m.close())); return; }
      if (tab === "ThePosterDB") { fill(content, posterDbPanel(opts.collection || it, slot, draw, () => m.close(), opts.pick)); return; }
      if (tab === "MediUX") { fill(content, mediuxPanel(opts.collection || it, slot, draw, () => m.close(), opts.pick)); return; }
      const prov = r.providers.find(p => p.name === tab);
      const list = tab === "*" ? r.images : r.images.filter(i => i.source === tab);
      const groups = r.languages.map(l => ({ code: l.code, imgs: list.filter(i => i.lang === l.code) }));
      const others = {};
      list.filter(i => !r.languages.some(l => l.code === i.lang)).forEach(i => (others[i.lang] ||= []).push(i));
      Object.keys(others).sort((a, b) => others[b].length - others[a].length).forEach(code => groups.push({ code, imgs: others[code], other: true }));
      if (opts.pick) groups.sort((a, b) => (b.code === "xx") - (a.code === "xx"));      // building: textless first, whatever the language preferences say
      const wide = ["backdrop", "stills", "seasonart"].includes(kind);
      let shown;
      if (r.flat) shown = list.length ? h("div", { class: "picks" + (wide ? " wide" : "") }, list.map(pick)) : null;
      else shown = groups.filter(g => g.imgs.length).map((g, n) => h("div", { class: "langgroup" },
        h("h4", {}, g.other ? T("Weitere Sprache · ") : `${n + 1}. `, langTitle(g.code), h("small", {}, ` ${g.imgs.length}`)),
        h("div", { class: "picks" + (wide ? " wide" : "") }, g.imgs.map(pick))));
      fill(content,
        kind !== "poster" && HINTS[kind] ? h("div", { class: "hint kindhint" }, HINTS[kind]) : null,
        prov && prov.state === "error" ? h("div", { class: "status bad" }, `[ !! ] ${prov.name}: ${prov.error}`) : null,
        tab === "*" ? r.providers.filter(p => p.state === "error").map(p => h("div", { class: "status bad" }, `[ !! ] ${p.name}: ${p.error}`)) : null,
        shown,
        list.length || kindLoading.has(kind) ? null : h("div", { class: "empty" }, kind === "poster" ? T("Keine Poster gefunden.") : T("Keine Bilder gefunden."),
          buildOpen ? h("div", { style: "margin-top:12px" }, T("Nichts Passendes?"), " ", buildBtn("btn sm primary", T("Bauen"))) : null));
    }
    fill(body, buildRow, kindBar, scopes ? scopeBar : null, tabs, siteRow, content); render();
  } catch (e) { fill(body, buildRow, h("div", { class: "status bad" }, e.message), siteRow, [h("h4", { style: "margin:18px 0 0;color:var(--accent)" }, T("ThePosterDB")), posterDbPanel(opts.collection || it, slot, draw, () => m.close(), opts.pick)]); }
}

/* ------------------------------------------------------------- Plex --- */
/** Every poster Plex holds for a title, season or collection (the one it shows now is marked): choose one to take it as the Kometa asset.
 *  Nothing goes back to Plex. The panel always says what it found, also when that is nothing or an error. */
function plexPanel(it, slot, draw, done) {
  const coll = it.type === "collection", enc = encodeURIComponent;
  const box = h("div", {}, h("div", { class: "empty" }, h("span", { class: "spin" }), T(" Frage Plex …")));
  const src = (i, preview) => coll ? `/api/collection-plex-photo?id=${enc(it.id)}&i=${i}${preview ? "&preview=1" : ""}` : `/api/items/${it.id}/plex-photo?slot=${enc(slot)}&i=${i}${preview ? "&preview=1" : ""}`;
  const take = async (i, el) => {
    el.classList.add("busy");
    try {
      if (coll) { const np = await saveCollectionPoster(it.id, it.title, create => api("/collection-poster/plex", { json: { id: it.id, i, create } })); if (!np) { el.classList.remove("busy"); return; } if (draw) draw(np); }
      else { const res = await api(`/items/${it.id}/${slot}/plex-import`, { json: { i } }); undoToast(T("Übernommen ✓"), res, draw); S.rain.add(it.id + "|" + slot); if (draw) draw(res.item); }
      done();
    } catch (e) { el.classList.remove("busy"); toast(e.message, "bad"); }
  };
  (async () => {
    await null;
    let r;
    try { r = await api(coll ? `/collection-plex-posters?id=${enc(it.id)}` : `/items/${it.id}/plex-posters?slot=${enc(slot)}`); }
    catch (e) { fill(box, h("div", { class: "status bad" }, `[ !! ] Plex: ${e.message}`)); return; }
    if (r.state === "nokey") { fill(box, h("div", { class: "empty" }, T("Plex ist nicht verbunden (Einstellungen → Plex)."))); return; }
    if (r.state !== "ok") { fill(box, h("div", { class: "status bad" }, `[ !! ] Plex: ${r.error}`)); return; }
    if (!r.images.length) { fill(box, h("div", { class: "empty" }, T("Plex hat dafür kein Poster gespeichert."))); return; }
    let bad = 0;
    const note = h("div", { class: "hint", style: "margin:0 0 10px" });
    const showNote = () => { note.textContent = TP(r.images.length, "Plex kennt ein Poster.", "Plex kennt {0} Poster.") + (bad ? " " + T("{0} davon ließen sich nicht laden.", bad) : "") + " " + T("Das markierte zeigt Plex gerade. Trägt es schon ein Overlay (z. B. von Kometa), würde Kometa es beim nächsten Lauf noch einmal überlagern."); };
    showNote();
    fill(box, note, h("div", { class: "picks" }, r.images.map(img => {
      const p = h("div", { class: "pick" + (img.selected ? " cur" : ""), title: T("Übernehmen"), onclick: () => take(img.i, p) },
        h("img", { loading: "lazy", alt: "", src: src(img.i, true), onerror: e => { e.target.replaceWith(h("div", { class: "cmpph missing" }, T("nicht ladbar"))); bad++; showNote(); p.onclick = null; } }),
        h("span", {}, img.selected ? T("Aktuell in Plex") : img.provider || "Plex"));
      return p;
    })));
  })();
  return h("div", { class: "tpdb" }, box);
}

/* -------------------------------------------------------- ThePosterDB --- */
/** The drop zone of the sites without an interface (ThePosterDB, MediUX): a downloaded picture goes to the tile (or becomes the background in the poster builder),
 *  several files or a ZIP open the review dialog. */
function posterDropZone(site, it, slot, draw, done, pick) {
  const coll = it.type === "collection", movie = it.type === "movie" || coll;
  const handle = files => {
    if (!files || !files.length) return;
    if (pick) {
      const f = files.map(x => x.file).find(x => x && /^image\//.test(x.type));
      if (!f) { toast(T("Keine Bilder gefunden"), "bad"); return; }
      const u = URL.createObjectURL(f); done(); pick({ url: u, preview: u, source: site, name: f.name, file: f });
      return;
    }
    const imgs = files.filter(f => IMG_EXT.test(f.path) || isImageFile(f.file));
    done();
    if (coll) {                                                                              // the poster of a collection
      if (files.length === 1 && imgs.length === 1) uploadCollectionPoster(it.id, it.title, imgs[0].file, site).then(np => { if (np) draw(np); }).catch(e => toast(e.message, "bad"));
      else importFiles(files, null, () => draw(null), null, null, { collection: it.id });
      return;
    }
    if (slot && files.length === 1 && imgs.length === 1) uploadSlot(it, slot, files, draw, site);   // one poster for this tile (the site is noted in the statistics)
    else importFiles(files, it.id, draw, it, true);                                           // several files: review dialog, title fixed
  };
  const zone = h("div", { class: "tpzone" }, h("b", {}, "＋"),
    h("div", {}, T("Heruntergeladenes Poster hier ablegen")),
    h("small", {}, pick ? T("Das Bild wird als Hintergrund dieses Posters übernommen. Poster von {0} enthalten meist Text – als Hintergrund taugen nur textlose Varianten.", site) : coll ? T("Ein einzelnes Bild ersetzt das Poster dieser Collection. Ein ZIP oder mehrere Bilder öffnen den Prüfdialog.") : T("Ein einzelnes Bild ersetzt das Poster dieses Films. Ein ZIP oder mehrere Bilder öffnen den Prüfdialog.")),
    h("div", { class: "row wrap", style: "justify-content:center;margin-top:10px" },
      h("button", { class: "btn sm primary", onclick: () => pickFiles(handle, !pick) }, T("Hochladen"))));
  if (movie || pick) makeDropTarget(zone, handle);
  return { zone, handle };
}

/** MediUX has no search address and no interface, but its title pages use the TMDb number: a button to the page of this title, then the same drop zone. */
function mediuxPanel(it, slot, draw, done, pick) {
  const coll = it.type === "collection", movie = it.type === "movie" || coll;
  const link = h("a", { class: "btn primary", target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer", hidden: true }, coll ? T("Collection auf MediUX öffnen ↗") : T("Auf MediUX öffnen ↗"));
  const filmLink = coll ? h("a", { class: "btn", target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer", hidden: true, title: T("Falls die Collection auf MediUX keine eigene Seite hat: die Seite des ersten Titels") }, T("Ersten Titel auf MediUX öffnen ↗")) : null;
  const note = h("div", { class: "hint", style: "margin:8px 0 0" }, h("span", { class: "spin" }), T(" Suche die TMDb-Nummer …"));
  (async () => {
    await null;                                                    // let the panel get into the page first
    if (coll) {
      let r = {}; try { r = await api(`/collection-tmdb-id?id=${encodeURIComponent(it.id)}`); } catch { /* no key or no answer */ }
      if (r.id) { link.href = `https://mediux.io/collections/${r.id}`; link.hidden = false; }
      if (r.film) { filmLink.href = `https://mediux.io/${r.kind === "show" ? "shows" : "movies"}/${r.film}`; filmLink.hidden = false; }
      if (r.id || r.film) note.remove(); else fill(note, T("Für diese Collection ist keine TMDb-Nummer bekannt. Suche sie direkt auf mediux.io."));
      return;
    }
    let id = it.tmdb_id;
    if (!id) { try { id = (await api(`/items/${it.id}/tmdb-id`)).id; } catch { /* no key or no answer */ } }
    if (id) { link.href = `https://mediux.io/${movie ? "movies" : "shows"}/${id}`; link.hidden = false; note.remove(); }
    else fill(note, T("Für diesen Titel ist keine TMDb-Nummer bekannt. Suche ihn direkt auf mediux.io."));
  })();
  const { zone } = posterDropZone("MediUX", it, slot, draw, done, pick);
  return h("div", { class: "tpdb" },
    pick || (coll && it.kind === "show") ? null : mediuxPull(it, draw, done),
    coll && it.kind === "show" ? h("p", { class: "hint" }, T("Für Serien-Sammlungen gibt es keine Mediux-Collection-Sets. Verlinke die Sammlung über die Quellen-Leiste; die einzelnen Serien haben eigene Mediux-Seiten.")) : null,
    h("ol", { class: "tpsteps" },
      h("li", {}, T("Oder die Seite dieses Titels auf MediUX öffnen, Poster oder Set wählen und herunterladen.")),
      h("li", {}, pick ? T("Das heruntergeladene Bild danach hier ablegen oder wählen: es wird als Hintergrund dieses Posters übernommen und erst mit dem fertigen Poster gespeichert.") : movie ? T("Die heruntergeladene Datei danach hier hochladen oder ablegen: p5assets benennt sie Kometa-konform und legt sie ab.")
        : slot ? T("Das Bild danach über „Ersetzen“ bzw. „Hochladen“ dieser Kachel wählen oder auf die Kachel ziehen: p5assets benennt es Kometa-konform und legt es ab.")
        : T("Das Set danach über „Set hochladen“ wählen oder einfach in die Serien-Ansicht ziehen: p5assets benennt es Kometa-konform und legt es ab."))),
    h("div", { class: "row wrap" }, link, filmLink), note,
    h("p", { class: "hint" }, T("Staffeln und Backdrops haben auf MediUX keine eigenen Seiten: Du findest sie auf der Seite der Serie bzw. des Films.")),
    movie || pick ? zone : null);
}

/** Pull a whole Show/Movie Set or a Collection Set by link: preview its posters, then store everything in one go. */
function mediuxPull(it, draw, done) {
  const isCol = it.type === "collection";
  const base = isCol ? `/collection-mediux-set?id=${encodeURIComponent(it.id)}` : `/items/${it.id}/mediux-set`;
  const progress = isCol ? `/collection-mediux-set/progress?id=${encodeURIComponent(it.id)}` : `${base}/progress`;
  const url = h("input", { type: "text", placeholder: "https://mediux.io/sets/12345", "aria-label": T("Mediux-Set-Link") });
  const out = h("div", { style: "margin-top:8px" });
  const load = h("button", { class: "btn sm primary" }, T("Set laden"));
  let found = null;
  const show = async () => {
    const value = url.value.trim();
    if (!value) return toast(T("Bitte einen Mediux-Set-Link einfügen"), "bad");
    found = null;
    fill(out, h("div", { class: "hint" }, h("span", { class: "spin" }), " " + T("Set wird geladen …")));
    try {
      const r = await api(base + (isCol ? "&url=" : "?url=") + encodeURIComponent(value));
      found = { ...r, url: value };
      const preview = isCol
        ? (r.entries || []).map(e => ({ image: e.image, label: e.kind === "collection" ? T("Collection-Poster") : `${e.title}${e.year ? ` (${e.year})` : ""}` }))
        : (r.slots || []).map(x => ({ image: x.image, label: slotLabel(x.slot, it.type) }));
      const figures = preview.map(x => h("figure", { style: "margin:0;flex:0 0 88px" },
        h("img", { src: "/api/proxy?url=" + encodeURIComponent(x.image.preview), alt: "", loading: "lazy", style: "width:88px;height:132px;object-fit:cover;border-radius:6px;display:block;background:rgba(127,127,127,.15)" }),
        h("figcaption", { style: "font-size:11px;text-align:center;margin-top:3px;opacity:.75", title: x.label }, x.label)));
      fill(out,
        h("div", { class: "row wrap", style: "align-items:baseline;gap:8px" },
          h("b", {}, r.set_title || T("Mediux-Set")),
          h("span", { class: "hint", style: "margin:0" }, r.creator ? T("von {0}", r.creator) : "")),
        r.same_title === false ? h("div", { class: "status bad" }, T("Das Set gehört zu „{0} ({1})“ und nicht zu diesem Titel.", r.title, r.year)) : null,
        figures.length ? h("div", { style: "display:flex;gap:8px;overflow-x:auto;margin:8px 0;padding-bottom:4px" }, figures) : null,
        isCol && r.unmatched && r.unmatched.length ? h("div", { class: "hint" }, T("Nicht im Set: {0}", r.unmatched.map(x => `${x.title}${x.year ? ` (${x.year})` : ""}`).join(", "))) : null,
        figures.length ? h("button", { class: "btn primary sm", onclick: apply }, T("Set übernehmen") + " (" + figures.length + ")")
          : h("div", { class: "hint" }, isCol ? T("Keine Poster aus diesem Set passen zu den Titeln dieser Collection.") : T("Dieses Set enthält keine Poster für diesen Titel.")));
    } catch (e) { fill(out, h("div", { class: "status bad" }, e.message)); }
  };
  const apply = async () => {
    if (!found) return;
    const btn = out.querySelector("button.primary");
    if (btn) btn.disabled = true;
    const prog = h("div", { class: "hint", style: "margin-top:8px" }, T("Set wird übernommen …"));
    out.append(prog);
    try {
      const start = await api(base, { method: "POST", json: { url: found.url } });
      prog.textContent = `0 / ${start.total}`;
      const poll = async () => {
        let p;
        try { p = await api(progress); }
        catch (e) { prog.remove(); toast(e.message, "bad"); if (btn) btn.disabled = false; return; }
        if (p.state === "running") { prog.textContent = `${p.done} / ${p.total}`; setTimeout(poll, 450); return; }
        prog.remove();
        if (p.state !== "done") { toast(p.error || T("Import fehlgeschlagen"), "bad"); if (btn) btn.disabled = false; return; }
        if (p.written && p.written.length) {
          toast(T("{0} Poster übernommen", p.written.length), "ok");
          done();
          if (isCol) { if (draw) draw(); }
          else if (p.item) draw ? draw(p.item) : loadItems().then(renderGrid);
          if (p.trash) undoToast(T("Mediux-Set übernommen"), p, draw);
        }
        if (p.failed && p.failed.length) toast(T("{0} Poster konnten nicht geladen werden", p.failed.length), "bad");
        if (!p.written || !p.written.length) { if (btn) btn.disabled = false; }
      };
      poll();
    } catch (e) { prog.remove(); toast(e.message, "bad"); if (btn) btn.disabled = false; }
  };
  load.onclick = show;
  url.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); show(); } };
  return h("div", { class: "mpull" },
    h("label", { class: "f" }, T("Mediux-Set-Link")),
    h("div", { class: "row wrap" }, h("div", { class: "grow", style: "min-width:220px" }, url), load),
    h("p", { class: "hint", style: "margin:6px 0 0" }, isCol
      ? T("Collection-Poster und die Poster der enthaltenen Titel kommen direkt aus dem öffentlichen Mediux-API.")
      : T("Poster und Staffelposter kommen direkt aus dem öffentlichen Mediux-API und werden Kometa-konform abgelegt.")),
    out);
}

/** ThePosterDB has no API and only lets signed-in users download, so p5assets does not fetch anything from there:
 *  a search link (in the arr naming of the folder) and a drop zone for what was downloaded in the browser.
 *  slot = a single tile (one poster, or a set that is then reviewed); slot = null: a whole series set. */
function posterDbPanel(it, slot, draw, done, pick) {      // pick(img): the poster builder takes the dropped picture as a background instead of saving it
  const base = (it.arr_folders && it.arr_folders[0]) || it.folder || `${it.title}${it.year ? ` (${it.year})` : ""}`;
  const bare = s => s.replace(/\s*[\{\[][^}\]]*[\}\]]/g, "").replace(/[:"&<>|\\\/*?;]+/g, " ").replace(/\s+/g, " ").trim();   // without {tvdb-…} / [...] and characters a firewall may dislike
  const enc = s => encodeURIComponent(s).replace(/[()!'*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  const coll = it.type === "collection", showCol = coll && it.kind === "show";
  const secSel = coll ? h("select", { "aria-label": T("Bereich"), onchange: () => upd() }, h("option", { value: "collections" }, T("Collections")),
    h("option", { value: showCol ? "shows" : "movies" }, showCol ? T("Serien") : T("Filme"))) : null;
  const section = () => coll ? secSel.value : it.type === "movie" ? "movies" : "shows";
  const term = h("input", { type: "text", value: lsGet("p5tpdbids") === "1" ? base : bare(base), "aria-label": T("Suchbegriff") });
  // no Referer: ThePosterDB's firewall blocked clicks coming from a local address (the same link typed by hand worked)
  const link = h("a", { class: "btn primary", target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer" }, T("Auf ThePosterDB suchen ↗"));
  const url = h("input", { type: "text", readOnly: true, class: "tpurl", "aria-label": T("Fertige Such-Adresse"), onfocus: e => e.target.select() });
  // Series: once the search is open in its tab the window has done its job (the download goes in via "Set hochladen" / the tile / dragging).
  // Movies: the window stays and has its own upload button, a handy workflow for a single poster.
  const movie = it.type === "movie" || coll;
  if (!movie && !pick) link.addEventListener("click", () => setTimeout(done, 150));
  const upd = () => { link.href = url.value = `https://theposterdb.com/search?term=${enc(term.value.trim())}&section=${section()}`; };
  const copy = h("button", { class: "btn sm", onclick: async () => {
    try { await navigator.clipboard.writeText(url.value); } catch { url.select(); document.execCommand("copy"); }
    toast(T("Link kopiert"), "ok");
  } }, T("Link kopieren"));
  term.oninput = upd; upd();
  const ids = h("input", { type: "checkbox", checked: lsGet("p5tpdbids") === "1", onchange: e => { lsSet("p5tpdbids", e.target.checked ? "1" : "0"); term.value = e.target.checked ? base : bare(base); upd(); } });
  const { zone } = posterDropZone("ThePosterDB", it, slot, draw, done, pick);
  return h("div", { class: "tpdb" },
    h("ol", { class: "tpsteps" },
      h("li", {}, T("Auf ThePosterDB suchen, Sprache und Set wählen und dort (angemeldet) herunterladen.")),
      h("li", {}, pick ? T("Das heruntergeladene Bild danach hier ablegen oder wählen: es wird als Hintergrund dieses Posters übernommen und erst mit dem fertigen Poster gespeichert.") : movie ? T("Die heruntergeladene Datei danach hier hochladen oder ablegen: p5assets benennt sie Kometa-konform und legt sie ab.")
        : slot ? T("Das Bild danach über „Ersetzen“ bzw. „Hochladen“ dieser Kachel wählen oder auf die Kachel ziehen: p5assets benennt es Kometa-konform und legt es ab.")
        : T("Das Set danach über „Set hochladen“ wählen oder einfach in die Serien-Ansicht ziehen: p5assets benennt es Kometa-konform und legt es ab."))),
    h("label", { class: "f" }, coll ? T("Suchbegriff (Name der Collection)") : T("Suchbegriff (englischer Ordnername aus Sonarr/Radarr)")),
    h("div", { class: "row wrap" }, h("div", { class: "grow", style: "min-width:220px" }, term), secSel, link),
    coll ? h("div", { class: "hint", style: "margin:2px 0 0" }, showCol ? T("Falls es unter „Collections“ nichts gibt: den Bereich „Serien“ wählen.") : T("Falls es unter „Collections“ nichts gibt: den Bereich „Filme“ wählen.")) : null,
    h("div", { class: "row", style: "margin-top:8px" }, h("div", { class: "grow" }, url), copy),
    h("div", { class: "hint", style: "margin:2px 0 0" }, T("Falls der Button blockiert wird: Link kopieren und in einen neuen Tab einfügen.")),
    coll ? null : h("label", { class: "opt", style: "margin-top:8px" }, ids, h("div", {}, T("Kennung wie {tvdb-123} mitsuchen"), h("small", {}, T("Ohne Kennung (Standard) wird nur „Titel (Jahr)“ gesucht.")))),
    h("p", { class: "hint" }, T("ThePosterDB bietet Downloads nur für angemeldete Nutzer an – deshalb lädt p5assets dort nichts selbst und braucht keine Zugangsdaten.")),
    movie || pick ? zone : null);
}

function openMediuxSet(it, draw) {
  const m = modal(T("MediUX – Set für {0}", it.title), mediuxPanel(it, null, draw, () => m.close()));
}
function openPosterDbSet(it, draw) {
  const m = modal(T("ThePosterDB durchsuchen – Set für {0}", it.title), posterDbPanel(it, null, draw, () => m.close()));
}

/* ================================================== files / drag & drop === */
let dragDepth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
const hasLink = e => e.dataTransfer && [...e.dataTransfer.types].includes("text/uri-list");      // a picture dragged out of a web page: a link, no file
const isDrag = e => hasFiles(e) || hasLink(e);
const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp|tiff?|avif)$/i;
const isImageFile = f => !!f && (/^image\//.test(f.type) || IMG_EXT.test(f.name || ""));       // the type can be empty (e.g. .webp / .avif on some systems): then the ending decides
// Dragging is not counted (enter / leave events get lost: Esc, a drop outside the window, a view that is redrawn, other browsers) but derived from the
// events that keep coming while a file is over the window. When they stop, or the mouse moves (the browser sends no mouse events during a drag), all is reset.
let dragWatch = 0;
const endDrag = () => {
  dragDepth = 0; clearTimeout(dragWatch);
  $("#dropveil").classList.remove("on"); document.body.classList.remove("dragging");
  document.querySelectorAll(".droptgt.dropping").forEach(el => el.classList.remove("dropping"));
};
const armDrag = () => { clearTimeout(dragWatch); dragWatch = setTimeout(endDrag, 1500); };
window.addEventListener("dragenter", e => {
  if (!isDrag(e)) return;
  document.body.classList.add("dragging"); armDrag();
  const open = !!document.querySelector(".scrim, .modalwrap");                    // with a detail view or a window open the tiles take the picture, no full-page drop area
  $("#dropveil").classList.toggle("on", hasFiles(e) && S.view === "dash" && !open && !(e.target.closest && e.target.closest(".droptgt")));
});
window.addEventListener("dragend", endDrag);
window.addEventListener("dragover", e => { if (isDrag(e)) { e.preventDefault(); document.body.classList.add("dragging"); armDrag(); } });
window.addEventListener("drop", async e => {
  if (!isDrag(e)) return;
  e.preventDefault(); endDrag();
  if (hasFiles(e) && S.view === "dash" && !document.querySelector(".scrim, .modalwrap")) importFiles(await collectFiles(e.dataTransfer));
});
["pointermove", "mousemove", "keydown", "blur", "pointerdown"].forEach(t => window.addEventListener(t, () => { if (document.body.classList.contains("dragging") || dragDepth) endDrag(); }, true));
document.addEventListener("visibilitychange", endDrag);

/** Make an element take dropped files. label = what happens ("Loslassen: Poster ersetzen"), shown on the tile while a file is over it.
 *  A picture dragged out of a web page arrives as a link: pictures of TMDb, TVDB and fanart.tv are fetched, others get an explaining message. */
function makeDropTarget(el, cb, label) {
  let off = 0;
  el.classList.add("droptgt");
  if (label) el.style.setProperty("--drop", JSON.stringify(label));
  // lit while events keep coming from the pointer over this element; it falls off by itself shortly after they stop (no counting of enter / leave)
  const on = () => { clearTimeout(off); el.classList.add("dropping"); off = setTimeout(() => el.classList.remove("dropping"), 600); };
  const out = () => { clearTimeout(off); off = setTimeout(() => el.classList.remove("dropping"), 70); };      // not at once: no flicker over buttons and text
  el.addEventListener("dragenter", e => { if (isDrag(e)) on(); });
  el.addEventListener("dragleave", () => out());
  el.addEventListener("dragover", e => { if (isDrag(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; on(); } });
  el.addEventListener("drop", async e => {
    if (!isDrag(e)) return;
    e.preventDefault(); e.stopPropagation(); clearTimeout(off); el.classList.remove("dropping"); endDrag();
    if (hasFiles(e)) { cb(await collectFiles(e.dataTransfer)); return; }
    const url = (e.dataTransfer.getData("text/uri-list") || "").split(/\r?\n/).find(l => l && !l.startsWith("#")) || "";
    try {
      if (!/^https?:\/\//i.test(url)) throw new Error("no link");
      const r = await fetch("/api/proxy?url=" + encodeURIComponent(url));
      if (!r.ok) throw new Error("blocked");
      const blob = await r.blob();
      let name = decodeURIComponent(url.split(/[?#]/)[0].split("/").pop() || "image");
      if (!IMG_EXT.test(name)) name += ".jpg";
      cb([{ file: new File([blob], name, { type: blob.type && blob.type !== "image/*" ? blob.type : "image/jpeg" }), path: name }]);
    } catch { toast(T("Das war ein Link, keine Datei. p5assets lädt nur von TMDb, TVDB und fanart.tv selbst: Bild speichern und die Datei hier ablegen."), "bad"); }
  });
}

async function collectFiles(dt) {
  const out = [];
  const entries = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length) return [...dt.files].map(f => ({ file: f, path: f.name }));
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, path: prefix + entry.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const e of batch) await walk(e, prefix + entry.name + "/");
      } while (batch.length);
    }
  }
  for (const e of entries) await walk(e, "");
  return out;
}

function pickFiles(cb, multiple = true, directory = false) {
  const inp = $("#picker");
  inp.value = ""; inp.multiple = multiple;
  inp.webkitdirectory = directory;
  inp.accept = directory ? "" : "image/*,.zip";
  inp.onchange = () => cb([...inp.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name })));
  inp.click();
}

/** "Set hochladen": ask whether a folder or a ZIP/images is meant (a folder cannot be picked in the same dialog). */
function pickSet(cb, builder) {
  const m = modal(builder ? T("Set laden") : T("Set hochladen"), h("div", {},
    h("p", { class: "hint", style: "margin-top:0" }, builder ? T("p5assets erkennt Poster und Staffeln an den Dateinamen und setzt die Bilder als Hintergründe der Kacheln. Gespeichert wird erst mit „Poster speichern“.") : T("Alle Bilder gehören zu dieser Serie. p5assets erkennt Poster und Staffeln an den Dateinamen und benennt sie Kometa-konform.")),
    h("div", { class: "row wrap" },
      h("button", { class: "btn primary", onclick: () => { m.close(); pickFiles(cb, true, true); } }, icon("folder", 16), T("Ordner wählen")),
      h("button", { class: "btn", onclick: () => { m.close(); pickFiles(cb, true); } }, icon("upload", 16), T("ZIP / Bilder wählen")))));
}

/* ------------------------------------------------------------ import --- */
async function importFiles(files, itemId, onDone, item, review, opts = {}) {      // opts.collection: files dropped on a collection tile
  if (!files || !files.length) return;
  const fd = new FormData();
  if (itemId) fd.append("item_id", itemId); else fd.append("world", S.world);
  if (opts.collection) fd.append("collection_id", opts.collection);
  files.forEach(f => fd.append("files", f.file, f.path));
  const bar = h("i", { style: "width:0%" });
  const m = modal(T("Lade hoch …"), h("div", {}, h("p", {}, TP(files.length, "Eine Datei wird übertragen", "{0} Dateien werden übertragen")), h("div", { class: "progress" }, bar)));
  let res;
  try {
    res = await new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", "/api/import"); x.setRequestHeader("X-Requested-With", "p5assets");
      x.upload.onprogress = e => { if (e.lengthComputable) bar.style.width = (e.loaded / e.total * 100) + "%"; };
      x.onload = () => { try { const d = JSON.parse(x.responseText); if (x.status === 401 && d.auth) { showLogin(); return reject(new Error(T("Anmeldung erforderlich"))); } x.status < 300 ? resolve(d) : reject(new Error(d.detail || x.status)); } catch { reject(new Error(T("Fehler ") + x.status)); } };
      x.onerror = () => reject(new Error(T("Netzwerkfehler")));
      x.send(fd);
    });
  } catch (e) { m.close(); toast(e.message, "bad"); return; }
  m.close();
  res.errors.forEach(e => toast(e, "bad"));
  if (!res.entries.length) { toast(T("Keine Bilder gefunden"), "bad"); return; }
  const allSet = res.entries.every(e => e.kind === "ignore" || e.item_id || e.collection_id);
  const used = res.entries.filter(e => e.item_id && e.slot && e.kind !== "ignore").map(e => e.slot);
  const twice = used.length !== new Set(used).size;      // two files for the same tile: let the user decide in the review
  if (review && item) return reviewImport(res, onDone, item, opts.builder);   // "Set hochladen": always the review dialog, series fixed
  if (itemId && allSet && !twice) {
    const clash = item ? [...new Set(used)].filter(k => item.slots[k] && item.slots[k].exists) : [];
    if (clash.length && !confirm(TP(clash.length, "Eine Kachel ist schon belegt ({1}{2}) und wird überschrieben. Fortfahren?", "{0} Kacheln sind schon belegt ({1}{2}) und werden überschrieben. Fortfahren?", clash.slice(0, 6).map(k => slotLabel(k, "show")).join(", "), clash.length > 6 ? " …" : ""))) {
      api("/import/" + res.session, { method: "DELETE" }).catch(() => {});
      return;
    }
    return applyImport(res.session, res.entries, onDone);
  }
  reviewImport(res, onDone, null, opts.builder);
}

async function applyImport(sid, entries, onDone, colInfo = {}) {
  let assignments = entries.filter(e => (e.item_id && e.slot) || e.collection_id).map(e => e.collection_id ? { file: e.id, collection_id: e.collection_id } : { file: e.id, item_id: e.item_id, slot: e.slot });
  // posters of collections whose folder does not exist yet: ask once before the folders are created
  const noFolder = [...new Set(assignments.filter(x => x.collection_id && colInfo[x.collection_id] && colInfo[x.collection_id].poster && !colInfo[x.collection_id].poster.folder).map(x => x.collection_id))];
  if (noFolder.length) {
    if (confirm(T("Für diese Collections gibt es im Collection-Ordner noch keinen Ordner: {0}. Jetzt anlegen?", noFolder.map(id => colInfo[id].title).join(", ")))) assignments.forEach(x => { if (noFolder.includes(x.collection_id)) x.create_folder = true; });
    else assignments = assignments.filter(x => !noFolder.includes(x.collection_id));
  }
  if (!assignments.length) { api("/import/" + sid, { method: "DELETE" }); return; }
  const items = assignments.filter(x => x.item_id);
  items.forEach(x => busyTile(x.item_id + "|" + x.slot, true));
  try {
    const r = await api(`/import/${sid}/apply`, { json: { assignments } });
    if (r.done.length) toast(T("{0} gespeichert ✓", pl(r.done.length, "Asset", "Assets")), "ok");
    r.failed.forEach(f => toast(f.error, "bad"));
    items.forEach(x => S.rain.add(x.item_id + "|" + x.slot));
    S.st.summary = r.summary; updateHero();
    if (onDone) onDone(items.length ? await api("/items/" + items[0].item_id) : undefined);
    await loadItems(); renderGrid();
  } catch (e) { toast(e.message, "bad"); } finally { items.forEach(x => busyTile(x.item_id + "|" + x.slot, false)); }
}

/** "Staffeln 1–3, 5" / "Staffel 3" / "Specials, Staffel 2": readable list of season numbers (0 = Specials). */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function seasonList(nums) {
  const sorted = [...new Set(nums)].sort((a, b) => a - b), ns = sorted.filter(n => n > 0), parts = [];
  for (let i = 0; i < ns.length;) {
    let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    parts.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : ns.slice(i, j + 1).join(", ")); i = j + 1;
  }
  const out = [];
  if (sorted.includes(0)) out.push(T("Specials"));
  if (ns.length) out.push(TP(ns.length, "Staffel {1}", "Staffeln {1}", parts.join(", ")));
  return out.join(" und ");
}

/** Is a set complete? Compares the files of ONE series with the seasons Plex (and Sonarr) know. `t` = public item, `rows` = used rows. */
function checkSet(t, rows) {
  const inSet = new Set(rows.map(r => r.slot));
  const known = Object.entries(t.slots).filter(([k, v]) => /^season-\d+$/.test(k) && !v.extra).map(([k, v]) => ({ n: +k.split("-")[1], exists: !!v.exists, arr: !!v.only_arr || !t.in_plex }));
  const plexNums = known.filter(s => !s.arr && s.n > 0).map(s => s.n), arrNums = known.filter(s => s.arr && s.n > 0).map(s => s.n);
  const relevant = t.in_plex ? plexNums : arrNums;            // what the set should cover (everything Plex has; for titles not in Plex: what Sonarr knows)
  const has = n => inSet.has("season-" + n), existing = n => known.some(s => s.n === n && s.exists);
  const missing = relevant.filter(n => !has(n)), covered = relevant.filter(has);
  const existsNote = miss => {      // missing in the set, but the tile already has an image in the assets folder
    const ex = miss.filter(existing);
    if (!ex.length) return "";
    return ex.length === miss.length ? TP(miss.length, " – im Assets-Ordner ist sie schon vorhanden", " – im Assets-Ordner sind sie schon vorhanden") : TP(ex.length === 1 && ex[0] > 0 ? 1 : 2, " – {1} ist schon im Assets-Ordner vorhanden", " – {1} sind schon im Assets-Ordner vorhanden", seasonList(ex));
  };
  const posterMissing = !inSet.has("poster"), posterExists = !!(t.slots.poster && t.slots.poster.exists);
  const early = [...arrNums.filter(has), ...rows.map(r => r.slot).filter(k => /^season-\d+$/.test(k) && !known.some(s => "season-" + s.n === k)).map(k => +k.split("-")[1])].filter(n => n > 0);
  const lines = [];
  lines.push({ cls: "", text: t.in_plex
    ? T("Plex kennt {0}{1}.", pl(plexNums.length, "Staffel", "Staffeln"), arrNums.length ? T(", Sonarr kennt zusätzlich {0}", seasonList(arrNums)) : "")
    : T("Noch nicht in Plex – Sonarr kennt {0}.", pl(arrNums.length, "Staffel", "Staffeln")) });
  lines.push({ cls: missing.length ? "bad" : "ok", text: relevant.length
    ? T("Das Set deckt {0} von {1} ab", covered.length, pl(relevant.length, "Staffel", "Staffeln")) + (missing.length ? TP(missing.length, " – es fehlt: {1}{2}", " – es fehlen: {1}{2}", seasonList(missing), existsNote(missing)) : "") + "."
    : T("Keine Staffeln bekannt – nur das Serienposter lässt sich prüfen.") });
  lines.push({ cls: posterMissing ? "bad" : "ok", text: posterMissing ? (posterExists ? T("Serienposter fehlt im Set (im Assets-Ordner ist eins vorhanden).") : T("Serienposter fehlt im Set.")) : T("Serienposter ist enthalten.") });
  if (known.some(s => s.n === 0)) lines.push({ cls: "", text: has(0) ? T("Specials sind enthalten.") : T("Specials sind nicht im Set (optional).") });
  if (early.length) lines.push({ cls: "", text: TP(early.length, "{1} gibt es in Plex noch nicht – sie wird vorab abgelegt.", "{1} gibt es in Plex noch nicht – sie werden vorab abgelegt.", cap(seasonList(early))) });
  const bySlot = {};
  rows.forEach(r => { (bySlot[r.slot] = bySlot[r.slot] || []).push(r.name.split("/").pop()); });
  const dups = Object.entries(bySlot).filter(([, names]) => names.length > 1);
  if (dups.length) lines.push({ cls: "bad", text: T("Doppelt belegt – {0}. Bei einem der Bilder das Häkchen entfernen (eine Kachel kann nur ein Bild haben).", dups.map(([k, names]) => `${slotLabel(k, "show")}: ${names.join(" / ")}`).join("; ")) });
  const replaced = rows.filter(r => t.slots[r.slot] && t.slots[r.slot].exists).length;
  if (replaced) lines.push({ cls: "warn", text: TP(replaced, "Ein vorhandenes Bild wird ersetzt.", "{0} vorhandene Bilder werden ersetzt.") });
  return { ok: !missing.length && !posterMissing && !dups.length, dups: dups.length, lines };
}

/** bo (the poster builder): { apply(sid, rows), hasBg(row), oldUrl(row) } – the pictures become backgrounds of builder tiles instead of Kometa assets. */
/** Old and new picture of an import row side by side, large. */
function importCompare(oldSrc, newSrc, name) {
  modal(name, h("div", { class: "impcmp" }, h("figure", {}, h("img", { src: oldSrc, alt: "" }), h("figcaption", {}, T("alt (wird ersetzt)"))), h("figure", {}, h("img", { src: newSrc, alt: "" }), h("figcaption", {}, T("neu")))));
}
function reviewImport(res, onDone, fixed, bo) {
  const rows = res.entries.map(e => ({ ...e, use: !!(e.item_id || e.collection_id) && e.kind !== "ignore" }));
  const colInfo = { ...(res.collections || {}) };          // collections some file is assigned to: { id, title, total, poster: { folder, exists } }
  const keyOf = r => r.collection_id ? "col:" + r.collection_id : r.item_id + "|" + r.slot;       // what a file occupies: a tile, or the poster of a collection
  const assigned = r => !!(r.item_id || r.collection_id);
  // two files for one tile: prefer the one named exactly "Title (Year)" (the other is probably a collection poster) and untick the rest
  const byTile = new Map();
  rows.filter(r => r.use && r.item_id).forEach(r => { const k = r.item_id + "|" + r.slot; byTile.set(k, [...(byTile.get(k) || []), r]); });
  const norm = t => normText(t).replace(/[^a-z0-9]+/g, " ").trim();
  byTile.forEach(rs => {
    if (rs.length < 2) return;
    const exact = rs.filter(r => norm(r.name.replace(/\.[^.]+$/, "").replace(/^.*\//, "")) === norm(`${r.item_title} ${r.item_year || ""}`));
    if (exact.length === 1) rs.forEach(r => { if (r !== exact[0]) { r.use = false; r.autoSkipped = true; } });
  });
  const targets = { ...(res.targets || {}) };
  if (fixed && !targets[fixed.id]) targets[fixed.id] = fixed;
  const list = h("div"), summary = h("div");
  let colMap = {};       // Plex collections of the world: id -> {title, members:[{id,title,year,has_poster}]}, for the set check of films
  if (Object.values(targets).some(t => (t.collections || []).length)) {
    api(`/collections?world=${res.world}`).then(r => { colMap = Object.fromEntries(r.collections.map(g => [g.id, g])); draw(); }).catch(() => {});
  }
  const count = () => rows.filter(r => r.use && assigned(r)).length;
  const apply = h("button", { class: "btn primary" });
  let dupBlock = false;     // two files for the same tile: the review must be fixed first (a tile holds one image)
  const refreshBtn = () => {
    const n = count(); apply.textContent = bo ? T("{0} als Hintergrund übernehmen", pl(n, "Bild", "Bilder")) : T("{0} übernehmen", pl(n, "Asset", "Assets")); apply.disabled = !n || dupBlock;
    apply.title = dupBlock ? T("Erst die doppelt belegten Kacheln auflösen: bei einem der Bilder das Häkchen entfernen") : "";
  };
  const ensureTarget = async id => { if (!targets[id]) { try { targets[id] = await api("/items/" + id); } catch { /* the check is optional */ } } };

  const fixedSlots = () => {
    if (!fixed) return null;
    // a file may carry a season far beyond the built-in range (long-running shows): offer at least what the set contains
    const top = Math.max(fixed.max_season ?? 50, ...rows.filter(r => r.item_id === fixed.id && /^season-\d+$/.test(r.slot)).map(r => seasonNum(r.slot)));
    return ["poster", ...Array.from({ length: top + 1 }, (_, n) => "season-" + n), ...Object.keys(fixed.slots).filter(k => !/^season-\d+$/.test(k) && k !== "poster")]
      .map(k => ({ slot: k, label: slotLabel(k, fixed.type) }));
  };
  const dupSlots = () => { const c = {}; rows.filter(r => r.use && r.item_id).forEach(r => { c[r.slot] = (c[r.slot] || 0) + 1; }); return c; };

  function buildRow(r, dups) {
    const t = r.item_id ? targets[r.item_id] : null, ci = r.collection_id ? colInfo[r.collection_id] : null;
    const sel = h("select", { onchange: e => { r.slot = e.target.value; draw(); } });
    const fillSlots = opts => fill(sel, opts.map(o => h("option", { value: o.slot, selected: o.slot === r.slot }, o.label)));
    const input = h("input", { type: "text", placeholder: T("Titel suchen …"), value: r.collection_id ? r.collection_title : r.item_id ? `${r.item_title}${r.item_year ? " (" + r.item_year + ")" : ""}` : "" });
    const list2 = h("div", { class: "list", hidden: true });
    if (r.collection_id) fillSlots([{ slot: "collection", label: T("Collection-Poster") }]);
    else if (fixed && r.item_id) fillSlots(fixedSlots());
    else if (r.item_id) {
      fillSlots([{ slot: r.slot, label: slotLabel(r.slot, t ? t.type : "show") }]);
      api(`/slots?world=${res.world}&q=` + encodeURIComponent(r.item_title || "")).then(os => { const o = os.find(x => x.id === r.item_id); if (o) fillSlots(o.slots); });
    }
    input.oninput = debounce(async () => {
      const opts = await api(`/slots?world=${res.world}&q=` + encodeURIComponent(input.value));
      list2.hidden = !opts.length;
      fill(list2, opts.map(o => h("div", { onclick: async () => {
        if (o.collection) {                                       // the poster of a Plex collection
          colInfo[o.collection_id] = { id: o.collection_id, title: o.title, total: o.total, poster: o.poster };
          r.collection_id = o.collection_id; r.collection_title = o.title; r.item_id = null; r.slot = "collection"; r.use = true; list2.hidden = true; draw(); return;
        }
        r.collection_id = null; r.collection_title = null;
        r.item_id = o.id; r.item_title = o.title; r.item_year = o.year; r.use = true;
        const want = r.kind === "poster" ? "poster" : r.season != null ? "season-" + r.season : "poster";
        r.slot = o.slots.some(s => s.slot === want) ? want : "poster";
        list2.hidden = true; await ensureTarget(o.id); draw();
      } }, `${o.title}${o.year ? " (" + o.year + ")" : ""} `, h("span", { class: "pill" }, o.collection ? T("Collection") : o.type === "movie" ? T("Film") : T("Serie")))));
    }, 200);
    input.onblur = () => setTimeout(() => (list2.hidden = true), 150);
    const chk = h("input", { type: "checkbox", checked: r.use, title: T("Übernehmen"), onchange: e => { r.use = e.target.checked; draw(); } });
    const pills = [];
    if (bo) { if (r.use && bo.hasBg(r)) pills.push(h("span", { class: "pill warn", title: T("Diese Kachel hat schon einen Hintergrund") }, T("ersetzt Hintergrund"))); }
    else if (r.use && ci && ci.poster && ci.poster.exists) pills.push(h("span", { class: "pill warn", title: T("Das Collection-Poster ist schon da und wird ersetzt") }, T("ersetzt vorhandenes Bild")));
    if (r.use && ci && ci.poster && !ci.poster.folder) pills.push(h("span", { class: "pill warn", title: T("Der Ordner der Collection wird nach Rückfrage angelegt") }, T("Ordner fehlt noch")));
    if (r.use && ci && !ci.poster) pills.push(h("span", { class: "pill bad", title: T("Für diese Welt ist kein Collection-Ordner bekannt (Einstellungen → Welten)") }, T("kein Collection-Ordner")));
    if (!bo && r.use && t && t.slots[r.slot] && t.slots[r.slot].exists) pills.push(h("span", { class: "pill warn", title: T("Für diese Kachel gibt es schon ein Bild") }, T("ersetzt vorhandenes Bild")));
    if (r.collection && !r.item_id && !r.collection_id) pills.push(h("span", { class: "pill warn", title: T("Der Dateiname deutet auf ein Collection-/Sammlungs-Poster hin – bitte selbst einen Titel wählen oder das Bild nicht übernehmen") }, T("vermutlich Collection-Poster")));
    if (r.use && assigned(r) && dups[keyOf(r)] > 1) pills.push(h("span", { class: "pill bad", title: T("Mehrere Dateien für dieselbe Kachel – nur die letzte bleibt") }, T("doppelt belegt")));
    if (r.autoSkipped && !r.use) pills.push(h("span", { class: "pill warn", title: T("Für diese Kachel gibt es eine Datei, die genau „Titel (Jahr)“ heißt – sie wurde bevorzugt") }, T("abgewählt: genauer Treffer vorhanden")));
    // what the file replaces: only an existing asset counts (a Plex preview is not replaced); for builder tiles the background that is set now
    const enc = encodeURIComponent, newSrc = `/api/import/${res.session}/${r.id}`;
    let old = null;
    if (r.use && bo) { const u = bo.oldUrl && bo.oldUrl(r); if (u) old = { thumb: u, full: u }; }
    else if (r.use && ci && ci.poster && ci.poster.exists) old = { thumb: `/api/collection-poster?id=${enc(r.collection_id)}&thumb=1`, full: `/api/collection-poster?id=${enc(r.collection_id)}` };
    else if (r.use && t && t.slots[r.slot] && t.slots[r.slot].exists) { const sl = t.slots[r.slot], v = sl.ver || sl.mtime || ""; old = { thumb: `/api/thumb/${t.id}/${r.slot}?v=${v}`, full: `/api/asset/${t.id}/${r.slot}?v=${v}` }; }
    const pic = old
      ? h("div", { class: "impic pair", role: "button", tabindex: 0, title: T("Altes und neues Bild groß ansehen"), onclick: () => importCompare(old.full, newSrc, r.name), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); importCompare(old.full, newSrc, r.name); } } },
        h("figure", {}, h("img", { class: "was", src: old.thumb, loading: "lazy", alt: "" }), h("figcaption", {}, T("alt"))), h("span", { class: "arr", "aria-hidden": "true" }, "→"),
        h("figure", {}, h("img", { src: newSrc, loading: "lazy", alt: "" }), h("figcaption", {}, T("neu"))))
      : h("div", { class: "impic" }, h("img", { src: newSrc, loading: "lazy", alt: "" }));
    return h("div", { class: "imp" + (r.use ? "" : " skip") },
      pic,
      h("div", { class: "fn" }, r.name, r.kind === "ignore" ? h("div", {}, h("span", { class: "pill bad" }, T("Hintergrund/Banner – ignoriert"))) : null),
      fixed && r.item_id
        ? h("div", { class: "c3 fixedtitle" }, h("b", {}, fixed.title + (fixed.year ? ` (${fixed.year})` : "")), h("span", { class: "pill ok" }, T("diese Serie")), pills)
        : h("div", { class: "ac c3" }, input, list2, pills.length ? h("div", { class: "pills" }, pills) : null),
      h("div", { class: "c4" }, sel), chk);
  }

  function draw() {
    const dups = {};
    rows.filter(r => r.use && assigned(r)).forEach(r => { const k = keyOf(r); dups[k] = (dups[k] || 0) + 1; });
    // groups: one per series (with the completeness check), movies, and everything without a title
    const series = new Map(), movies = [], loose = [], cols = new Map(), colPosters = [];
    for (const r of rows) {
      if (r.collection_id) { colPosters.push(r); continue; }
      const t = r.item_id ? targets[r.item_id] : null;
      if (t && t.type === "show") { if (!series.has(r.item_id)) series.set(r.item_id, []); series.get(r.item_id).push(r); }
      else if (t) {
        // a film appears in every (visible) Plex collection it belongs to: the same row, the same tick box
        const cids = (t.collections || []).map(c => c.id).filter(id => colMap[id] && !colMap[id].hidden);
        cids.forEach(cid => { if (!cols.has(cid)) cols.set(cid, []); cols.get(cid).push(r); });
        if (!cids.length) movies.push(r);
      } else loose.push(r);
    }
    const checks = [...series].map(([id, rs]) => ({ id, rs, t: targets[id], chk: checkSet(targets[id], rs.filter(r => r.use)) }));
    const dupN = checks.filter(c => c.chk.dups).length, okN = checks.filter(c => c.chk.ok).length, incN = checks.length - okN - dupN;
    const movieDup = movies.some(r => r.use && dups[keyOf(r)] > 1);
    dupBlock = Object.values(dups).some(n => n > 1);
    fill(summary,
      checks.length > 1 ? h("div", { class: "setsum" }, h("b", {}, pl(checks.length, "Serie", "Serien") + ":"),
        h("span", { class: "pill ok" }, T("{0} vollständig", okN)), incN ? h("span", { class: "pill warn" }, T("{0} unvollständig", incN)) : null,
        dupN ? h("span", { class: "pill bad" }, T("{0} mit doppelt belegten Kacheln", dupN)) : null) : null,
      dupBlock ? h("div", { class: "status bad", style: "margin-bottom:10px" }, T("[ !! ] Eine Kachel kann nur ein Bild haben: Bei doppelt belegten Kacheln (rot markiert) bitte bei einem der Bilder das Häkchen entfernen oder eine andere Kachel wählen.")) : null);
    const group = (title, pillEl, open, body, lines) => h("details", { class: "impgroup", open },
      h("summary", {}, h("b", {}, title), h("span", { class: "grow" }), pillEl),
      lines ? h("ul", { class: "setcheck" }, lines.map(l => h("li", { class: l.cls }, l.text))) : null, body);
    fill(list,
      checks.map(c => group(`${c.t.title}${c.t.year ? ` (${c.t.year})` : ""} · ${pl(c.rs.length, "Bild", "Bilder")}`,
        h("span", { class: "pill " + (c.chk.dups ? "bad" : c.chk.ok ? "ok" : "warn") }, c.chk.dups ? T("doppelt belegt") : c.chk.ok ? T("Set vollständig") : T("unvollständig")),
        checks.length === 1 || !c.chk.ok, c.rs.map(r => buildRow(r, dups)), c.chk.lines)),
      [...cols].sort((x, y) => colMap[x[0]].total - colMap[y[0]].total).map(([cid, rs]) => {
        const g = colMap[cid], used = new Set(rs.filter(r => r.use).map(r => r.item_id));
        const lacking = g.members.filter(mb => !mb.has_poster && !used.has(mb.id));
        const dupC = rs.some(r => r.use && dups[keyOf(r)] > 1);
        return group(`${g.title} · ${pl(rs.length, "Bild", "Bilder")}`,
          [h("span", { class: "pill " + (dupC ? "bad" : lacking.length ? "warn" : "ok") }, dupC ? T("doppelt belegt") : lacking.length ? T("{0} von {1} ohne Poster", lacking.length, g.total) : T("Collection vollständig")),
            h("button", { class: "btn ghost sm", title: T("Diese Collection ausblenden (gilt auch im Reiter „Collections“) – z. B. eine Sammel-Collection, die keine Filmreihe ist"),
              onclick: e => { e.preventDefault(); e.stopPropagation(); g.hidden = true; api("/collections/hidden", { json: { id: cid, hidden: true, title: g.title, count: g.total } }).then(() => { S.st.config.hidden_collections = [...(S.st.config.hidden_collections || []), { id: cid, title: g.title, count: g.total }]; }).catch(() => {}); draw(); } }, T("Ausblenden"))],
          true, rs.map(r => buildRow(r, dups)), [{ cls: lacking.length ? "warn" : "ok",
            text: lacking.length ? T("Plex-Collection „{0}“: es fehlt noch ein Poster für {1}", g.title, lacking.map(x => x.title + (x.year ? " (" + x.year + ")" : "")).join(", ")) : T("Plex-Collection „{0}“: alle {1} Filme haben ein Poster", g.title, g.total) }]);
      }),
      colPosters.length ? group(T("Collection-Poster · {0}", pl(colPosters.length, "Bild", "Bilder")), colPosters.some(r => r.use && dups[keyOf(r)] > 1) ? h("span", { class: "pill bad" }, T("doppelt belegt")) : null, true, colPosters.map(r => buildRow(r, dups))) : null,
      movies.length ? group(T("Filme · {0}", pl(movies.length, "Bild", "Bilder")), movieDup ? h("span", { class: "pill bad" }, T("doppelt belegt")) : null, true, movies.map(r => buildRow(r, dups))) : null,
      loose.length ? group(`${checks.length || movies.length ? T("Nicht zugeordnet") : T("Bilder")} · ${pl(loose.length, "Bild", "Bilder")}`, loose.some(r => r.kind !== "ignore") ? h("span", { class: "pill warn" }, T("bitte Titel wählen")) : null, true, loose.map(r => buildRow(r, dups))) : null);
    refreshBtn();
  }
  draw();
  const m = modal(T("{0} erkannt", pl(rows.length, "Bild", "Bilder")), h("div", {},
    h("p", { class: "hint" }, fixed ? T("Alle Bilder gehören zu „{0}“. Die Zuordnung zu Poster und Staffeln erkennt p5assets an den Dateinamen – prüfe oder ändere sie. Die Dateien werden Kometa-konform benannt (poster, Season01 …).", fixed.title)
      : T("Zuordnung automatisch anhand von Datei- und Ordnernamen (nur Titel dieser Welt). Prüfe oder ändere sie – die Dateien werden Kometa-konform benannt (poster, Season01 …).")), summary, list),
    [apply, h("button", { class: "btn", onclick: () => { api("/import/" + res.session, { method: "DELETE" }); m.close(); } }, T("Abbrechen")),
      h("span", { class: "spacer" }),
      h("span", { class: "hint" }, T("{0} von {1} zugeordnet", rows.filter(assigned).length, rows.length))]);
  apply.onclick = async () => { m.close(); const picked = rows.filter(r => r.use && assigned(r)); if (bo) await bo.apply(res.session, picked); else await applyImport(res.session, picked, onDone, colInfo); };
}

/* ======================================================= wizard / setup === */
/* ============================================================ login === */
/** Fun line after a wrong password: typed letter by letter in red under the password field (terminal look); takes no focus, blocks nothing. */
let funTimer = null;
function funLine(el) {
  clearInterval(funTimer);
  const text = T("> Ah ah ah, you didn’t write the magic word!"), typed = h("span", {}), cur = h("u", {});
  fill(el, typed, cur);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { typed.textContent = text; cur.remove(); return; }
  let i = 0;
  funTimer = setInterval(() => { typed.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(funTimer); }, 32);
}

function showLogin(note) {
  if (S.view === "login") return;
  S.view = "login";
  clearInterval(S.logTimer); clearInterval(S.poll); clearTimeout(S.dimTimer);
  document.querySelectorAll(".modalwrap, .scrim").forEach(el => el.remove());
  $("#foot").replaceChildren();
  try { const hue = +localStorage.getItem("p5hue"); const t = themeOf(Number.isFinite(hue) && hue >= 0 ? hue : 140), st = document.documentElement.style;
    st.setProperty("--h", hue >= 0 ? hue : 140); st.setProperty("--sat", t.sat + "%"); st.setProperty("--lit", t.lit + "%"); } catch { /* default colour */ }
  const user = h("input", { type: "text", name: "username", autocomplete: "username", autocapitalize: "none", spellcheck: false, "aria-label": T("Benutzername"), required: true });
  const pass = h("input", { type: "password", name: "password", autocomplete: "current-password", "aria-label": T("Passwort"), required: true, oninput: () => { clearInterval(funTimer); funEl.replaceChildren(); } });
  const remember = h("input", { type: "checkbox", checked: true, style: "accent-color:var(--accent)" });
  const err = h("div", { class: "status bad", role: "alert", hidden: true });
  const funEl = h("div", { class: "funline", "aria-live": "polite" });
  const go = h("button", { class: "btn primary", type: "submit", style: "width:100%;justify-content:center" }, T("Anmelden"));
  const form = h("form", { class: "logincard", onsubmit: async e => {
    e.preventDefault(); err.hidden = true; go.disabled = true;
    try {
      await api("/auth/login", { json: { username: user.value, password: pass.value, remember: remember.checked } });
      S.view = ""; clearInterval(funTimer); app.replaceChildren(); boot();
    } catch (ex) {
      err.hidden = false; err.textContent = "[ !! ] " + ex.message; go.disabled = false;
      if (!/Zu viele|Too many/.test(ex.message)) { pass.value = ""; pass.focus(); if (S.auth && S.auth.fun !== false) funLine(funEl); }     // focus stays in the field: type again right away
    }
  } },
    h("div", { class: "logo" }, h("i", { class: "logomark", "aria-hidden": "true" }, "p5"), h("span", {}, "assets", h("u", {}, "_"))),
    h("h1", {}, T("Anmeldung")), note ? h("p", { class: "hint" }, note) : h("p", { class: "hint" }, T("Bitte melde dich an, um p5assets zu nutzen.")),
    h("label", { class: "f" }, T("Benutzername")), user, h("label", { class: "f" }, T("Passwort")), pass, funEl,
    h("label", { class: "opt compact", style: "margin:6px 0 14px" }, remember, T("Angemeldet bleiben (30 Tage)")),
    err, go,
    h("details", { class: "how", style: "margin-top:18px" }, h("summary", {}, T("Passwort vergessen?")), h("div", { class: "hint" },
      T("Das geht nur mit Zugriff auf den Server. Eine dieser Möglichkeiten:"),
      h("ol", {}, h("li", {}, T("Im Container ausführen: "), h("code", {}, "docker exec -it p5assets python -m app.auth reset"), T(" (neues Passwort setzen oder Anmeldung ausschalten).")),
        h("li", {}, T("Die Umgebungsvariable "), h("code", {}, "P5_AUTH_RESET=1"), T(" setzen und den Container neu starten (die Anmeldung wird zurückgesetzt, Variable danach wieder entfernen).")),
        h("li", {}, T("Die Datei "), h("code", {}, "/config/auth.json"), T(" löschen."))))));
  fill(app, h("div", { class: "login" }, h("div", { class: "loginlang" }, langSwitch()), form));
  api("/auth/state").then(a => { S.auth = a; }).catch(() => {});
  user.focus();
}

function wAuth(nav) {
  const a = S.auth || { enabled: false };
  const st = statusEl(), fun = a.fun !== false;
  const field = (label, type, auto) => { const i = h("input", { type, autocomplete: auto, spellcheck: false, autocapitalize: "none" }); return { i, el: [h("label", { class: "f" }, label), i] }; };
  const reload = async () => { S.auth = await api("/auth/state"); drawWiz(); };
  if (!a.enabled) {
    const u = field(T("Benutzername"), "text", "username"), p1 = field(T("Passwort (mindestens 8 Zeichen)"), "password", "new-password"), p2 = field(T("Passwort wiederholen"), "password", "new-password");
    return h("div", {}, h("h1", {}, T("Anmeldung")),
      h("p", { class: "lead" }, T("Optional: Schütze p5assets mit Benutzername und Passwort. Im reinen Heimnetz brauchst du das nicht zwingend – sobald p5assets von außen erreichbar ist, solltest du es einschalten. Du kannst diesen Schritt überspringen und später in den Einstellungen nachholen.")),
      h("div", { class: "apirow" }, u.el, p1.el, p2.el,
        h("div", { class: "row", style: "margin-top:14px" }, h("button", { class: "btn primary", onclick: async e => {
          if (p1.i.value !== p2.i.value) return setStatus(st, false, T("Die Passwörter stimmen nicht überein"));
          try { await busy(e.currentTarget, () => api("/auth/setup", { json: { username: u.i.value, password: p1.i.value } })); toast(T("Anmeldung eingeschaltet ✓"), "ok"); await reload(); }
          catch (err) { setStatus(st, false, err.message); }
        } }, T("Anmeldung einschalten"))), st),
      h("p", { class: "hint" }, T("Passwort vergessen? Mit Zugriff auf den Server lässt es sich zurücksetzen: "), h("code", {}, "docker exec -it p5assets python -m app.auth reset"), T(" (Details auf der Anmeldeseite und in der README).")),
      nav(null, S.wizSettings ? T("Weiter") : T("Überspringen")));
  }
  const cur = field(T("Aktuelles Passwort"), "password", "current-password"), nu = field(T("Neuer Benutzername (leer = unverändert)"), "text", "username"),
    np = field(T("Neues Passwort (leer = unverändert)"), "password", "new-password"), np2 = field(T("Neues Passwort wiederholen"), "password", "new-password");
  nu.i.value = a.user || "";
  const off = field(T("Passwort zur Bestätigung"), "password", "current-password");
  const state = h("span", { class: "state" }, fun ? T("An") : T("Aus"));
  const funSw = h("input", { type: "checkbox", checked: fun, onchange: async e => {
    state.textContent = e.target.checked ? T("An") : T("Aus"); e.target.closest(".switch").classList.toggle("on", e.target.checked);
    try { await api("/auth/change", { json: { fun: e.target.checked } }); S.auth.fun = e.target.checked; } catch (err) { toast(err.message, "bad"); }
  } });
  return h("div", {}, h("h1", {}, T("Anmeldung")),
    h("p", { class: "lead" }, T("Die Anmeldung ist eingeschaltet. Angemeldet als "), h("b", {}, a.user), "."),
    h("div", { class: "apirow" }, h("h3", {}, T("Benutzername oder Passwort ändern")), cur.el, nu.el, np.el, np2.el,
      h("div", { class: "row", style: "margin-top:14px" }, h("button", { class: "btn primary", onclick: async e => {
        if (np.i.value && np.i.value !== np2.i.value) return setStatus(st, false, T("Die neuen Passwörter stimmen nicht überein"));
        const json = { current_password: cur.i.value };
        if (nu.i.value.trim() !== a.user) json.username = nu.i.value;
        if (np.i.value) json.new_password = np.i.value;
        if (json.username === undefined && !json.new_password) return setStatus(st, false, T("Nichts geändert"));
        try { await busy(e.currentTarget, () => api("/auth/change", { json })); toast(T("Gespeichert ✓ – andere Geräte müssen sich neu anmelden"), "ok"); [cur.i, np.i, np2.i].forEach(i => { i.value = ""; }); await reload(); }
        catch (err) { setStatus(st, false, err.message); }
      } }, T("Speichern"))), st),
    h("div", { class: "apirow" }, h("div", { class: "row" }, h("div", { class: "grow" }, h("h3", {}, T("Spaß-Meldung bei falschem Passwort")), h("div", { class: "hint" }, T("Ein getippter Spruch in Rot unter dem Passwortfeld nach einem Fehlversuch. Er stört die Eingabe nicht."))),
      h("label", { class: "switch" + (fun ? " on" : "") }, state, funSw, h("i")))),
    h("div", { class: "row wrap", style: "margin:14px 0" }, h("button", { class: "btn", onclick: async () => { await api("/auth/logout", { method: "POST" }); location.reload(); } }, T("Abmelden"))),
    h("details", { class: "how" }, h("summary", {}, T("Anmeldung ausschalten")), h("div", { class: "apirow" }, off.el,
      h("div", { class: "row", style: "margin-top:14px" }, h("button", { class: "btn danger", onclick: async e => {
        try { await busy(e.currentTarget, () => api("/auth/disable", { json: { password: off.i.value } })); toast(T("Anmeldung ausgeschaltet"), "ok"); await reload(); }
        catch (err) { setStatus(st, false, err.message); }
      } }, T("Anmeldung ausschalten"))))),
    nav(null, T("Weiter")));
}

const STEP_LABELS = { get welcome() { return T("Start"); }, get plex() { return T("Plex"); }, get libs() { return T("Bibliotheken"); }, get arr() { return T("Sonarr/Radarr"); }, get worlds() { return T("Welten"); }, get assign() { return T("Zuordnung"); }, get apis() { return T("Quellen"); }, get notify() { return T("Benachrichtigungen"); }, get auth() { return T("Anmeldung"); }, get done() { return T("Fertig"); } };
const STEP_GROUPS = [["Verbindungen", ["plex", "libs", "arr"]], ["Welten", ["worlds", "assign"]], ["Weiteres", ["apis", "notify", "auth"]]];     // group names are translated where they are shown
// "Zuordnung" only exists when there is more than one world
const stepList = () => ["welcome", "plex", "libs", "arr", "worlds", ...(cfg().worlds.length > 1 ? ["assign"] : []), "apis", "notify", "auth", "done"];

async function wizard(settings = false) {
  S.view = "wiz";
  S.wizSettings = settings;
  S.navList = settings;        // on phones the settings start with the list of pages
  await loadState();
  S.settingsSig = settings ? scanSig() : null;     // remembered to decide on closing whether a rescan is needed
  S.step = settings ? "plex" : (stepList().includes(S.step) ? S.step : "welcome");
  S.reached = settings ? 99 : Math.max(S.reached || 0, stepList().indexOf(S.step));
  drawWiz();
}

function goStep(name) {
  const list = stepList();
  S.step = list.includes(name) ? name : "worlds";
  S.navList = false;
  S.reached = Math.max(S.reached || 0, list.indexOf(S.step));
  drawWiz();
}
const stepNext = () => { const l = stepList(); goStep(l[Math.min(l.length - 1, l.indexOf(S.step) + 1)]); };
const stepPrev = () => { const l = stepList(); goStep(l[Math.max(0, l.indexOf(S.step) - 1)]); };

function drawWiz() {
  setAccent();
  const list = stepList();
  const idx = list.indexOf(S.step);
  const nav = (next, label = T("Weiter"), disabled = false) => h("div", { class: "row", style: "margin-top:26px" },
    idx > 0 && !(S.wizSettings && S.step === "plex") ? h("button", { class: "btn", onclick: stepPrev }, T("Zurück")) : null,
    S.wizSettings ? h("button", { class: "btn ghost", onclick: closeSettings }, T("Schließen")) : null,
    h("span", { class: "spacer" }),
    h("button", { class: "btn primary", disabled, onclick: next || stepNext }, label));
  const view = { welcome: wWelcome, plex: wPlex, libs: wLibs, arr: wArr, worlds: wWorlds, assign: wAssign, apis: wApis, notify: wNotify, auth: wAuth, done: wDone }[S.step];
  // phones: settings = list of pages (iOS style) → page with "‹ Einstellungen"; onboarding = progress bar instead of a navigation
  const mobile = matchMedia("(max-width:820px), (max-height:520px)").matches;      // phones, also in landscape (the sidebar would not fit)
  if (mobile && S.wizSettings && S.navList) {
    const rows = names => names.filter(n => list.includes(n)).map(n => h("button", { class: "mrow", onclick: () => goStep(n) }, h("span", {}, STEP_LABELS[n]), h("i", { "aria-hidden": "true" }, "›")));
    return fill(app, h("div", { class: "wiz" }, h("div", { class: "wizbar" }, logoEl("assets"), langSwitch()), h("div", { class: "mlist" }, h("h1", {}, T("Einstellungen")),
      STEP_GROUPS.map(([g, names]) => [h("div", { class: "navgrp" }, T(g)), h("div", { class: "mgroup" }, rows(names))]),
      h("div", { style: "margin-top:22px" }, h("button", { class: "btn", onclick: closeSettings }, T("Schließen"))))));
  }
  const top = !mobile ? null : S.wizSettings
    ? h("button", { class: "mback", onclick: () => { S.navList = true; drawWiz(); } }, T("‹ Einstellungen"))
    : h("div", { class: "mprog" }, h("div", { class: "hint", style: "margin:0 0 6px" }, T("Schritt {0} von {1} · {2}", idx + 1, list.length, STEP_LABELS[S.step])),
      h("div", { class: "bar" }, h("i", { style: `width:${Math.round(((idx + 1) / list.length) * 100)}%` })));
  // sidebar: grouped steps; in settings every step is reachable, during onboarding only the ones visited so far
  const shown = list.map((name, i) => ({ name, i })).filter(s => !(S.wizSettings && (s.name === "welcome" || s.name === "done")));
  const stepBtn = (s, n) => {
    const reachable = S.wizSettings || s.i <= (S.reached || 0);
    return h("button", { class: (s.name === S.step ? "on " : "") + (s.i < idx ? "done" : ""), disabled: !reachable, title: reachable ? T("Zu „{0}“ springen", STEP_LABELS[s.name]) : T("Erst die vorherigen Schritte abschließen"),
      "aria-current": s.name === S.step ? "step" : null, onclick: () => goStep(s.name) }, S.wizSettings ? null : h("b", {}, String(n + 1).padStart(2, "0")), STEP_LABELS[s.name]);
  };
  const side = [];
  let lastGroup = null;
  shown.forEach((s, n) => {
    const g = (STEP_GROUPS.find(([, names]) => names.includes(s.name)) || [null])[0];
    if (g !== lastGroup && g) side.push(h("div", { class: "navgrp" }, T(g)));
    lastGroup = g;
    side.push(stepBtn(s, n));
  });
  fill(app, h("div", { class: "wiz" },
    h("div", { class: "wizbar" }, logoEl("assets"), langSwitch()),
    h("div", { class: "wlayout" },
      mobile ? top : h("nav", { class: "stepnav", "aria-label": S.wizSettings ? T("Einstellungen") : T("Einrichtung") }, side),
      h("div", { class: "wcard" }, view(nav, cfg())))));
}

/** What influences the title list: if one of these changed while the settings were open, closing them rescans. */
function scanSig() {
  const c = cfg();
  return JSON.stringify({
    plex: [c.plex.url, c.plex.server_name, c.plex.token],
    libs: c.libraries.map(l => [l.key, l.enabled, l.world]),
    worlds: c.worlds.map(w => [w.id, w.assets_path, w.search_depth, w.mirror_coming_soon, w.collections_dir]),
    arr: c.arr.map(a => [a.id, a.kind, a.name, a.url, a.api_key, a.world, a.hide_unmonitored]),
    assets: [c.assets.asset_folders, c.assets.ignore_specials, c.assets.provider_ids],
  });
}

async function closeSettings() {
  const before = S.settingsSig;
  await loadState(); dashboard();
  if (before != null && before !== scanSig()) { toast(T("Einstellungen geändert – Bibliotheken werden neu eingelesen"), "ok"); doScan(); }
  S.settingsSig = null;
}

const wWelcome = nav => h("div", {},
  h("div", { class: "big term" }, T("p5assets_")),
  h("h1", {}, T("Willkommen bei p5assets")),
  h("p", { class: "lead" }, T("Behalte den Überblick über fehlende Poster und Staffelcover deiner Plex-Bibliothek – und ersetze sie in Sekunden per Drag & Drop. Alle Dateien werden automatisch Kometa-konform benannt.")),
  [["01", T("Plex verbinden"), T("per Plex-Login oder Adresse + Token")], ["02", T("Bibliotheken wählen"), T("Filme und Serien")],
   ["03", T("Optional: Sonarr & Radarr"), T("auch Titel und Staffeln, die noch nicht in Plex sind")],
   ["04", T("Welten & Assets-Ordner"), T("z. B. HD und 4K getrennt, jede Welt mit eigenem Ordner und eigener Farbe")],
   ["05", T("Optional: TMDb, TVDB, fanart.tv"), T("zum Herunterladen fehlender Poster")]]
    .map(([i, title, sub]) => h("div", { class: "opt step", style: "cursor:default" }, h("b", { class: "stepno" }, i), h("div", {}, title, h("small", {}, sub)))),
  nav(null, T("Los geht’s")));

function statusEl() { return h("div", { class: "status" }); }
function setStatus(el, ok, msg) { el.className = "status " + (ok ? "ok" : "bad"); el.textContent = (ok ? T("[ OK ] ") : "[ !! ] ") + msg; }

/** Address input split into protocol (dropdown), host (typed by hand) and port (own field with an example). */
function urlFields(initial, examplePort, onChange) {
  const parse = u => { let proto = "http", host = "", port = ""; if (u) { try { const x = new URL(u.includes("://") ? u : "http://" + u); proto = x.protocol.replace(":", ""); host = x.hostname; port = x.port; } catch { /* ignore */ } } return { proto, host, port }; };
  const p = parse(initial);
  const change = () => onChange && onChange();
  const proto = h("select", { style: "width:128px;flex:none", title: T("Protokoll"), onchange: change }, ["http", "https"].map(v => h("option", { value: v, selected: p.proto === v }, v + "://")));
  const host = h("input", { type: "text", value: p.host, placeholder: T("IP-Adresse oder Hostname"), onchange: change });
  const port = h("input", { type: "text", inputMode: "numeric", value: p.port, placeholder: examplePort, title: T("Leer = {0}", examplePort), style: "width:110px;flex:none", onchange: change });
  return {
    el: h("div", { class: "row" }, proto, h("div", { class: "grow" }, host), h("span", {}, ":"), port),
    get: () => host.value.trim() ? `${proto.value}://${host.value.trim()}:${port.value.trim() || examplePort}` : "",
    set: u => { const q = parse(u); proto.value = q.proto; host.value = q.host; port.value = q.port; },
  };
}

function wPlex(nav, c) {
  const connected = !!c.plex.token && !!c.plex.url;
  const addr = urlFields(c.plex.url, "32400");
  const token = h("input", { type: "password", placeholder: "X-Plex-Token", value: c.plex.token });
  const st = statusEl(); const serverList = h("div");
  if (connected) { st.className = "status ok"; st.textContent = T("[ OK ] Verbunden mit {0}", c.plex.server_name || c.plex.url); }
  const connect = async (btn, body) => {
    try {
      const r = await busy(btn, () => api("/plex/connect", { json: body }));
      setStatus(st, true, T("Verbunden mit {0} ({1})", r.server.name, pl(r.libraries.length, "Bibliothek", "Bibliotheken")));
      addr.set(r.url); token.value = "********"; await loadState(); nextBtn.disabled = false; fill(serverList);
    } catch (e) { setStatus(st, false, e.message); }
  };
  const login = h("button", { class: "btn primary", onclick: async () => {
    const win = window.open("", "_blank");
    try {
      const pin = await api("/plex/pin", { method: "POST" });
      if (win) win.location = pin.auth_url; else toast(T("Popup blockiert – bitte erlauben"), "bad");
      fill(st, h("span", { class: "spin" }), T(" Warte auf Plex-Login …")); st.className = "status";
      const t0 = Date.now();
      while (Date.now() - t0 < 5 * 60e3) {
        await new Promise(r => setTimeout(r, 1500));
        const r = await api("/plex/pin/" + pin.id);
        if (r.ready) {
          if (win) win.close();
          if (!r.servers.length) return setStatus(st, false, T("Keine Server in diesem Account gefunden"));
          st.textContent = ""; st.className = "status";
          fill(serverList, h("label", { class: "f" }, T("Server wählen")), r.servers.map(s => h("div", { class: "srv", onclick: ev => connect(ev.currentTarget, { token: s.token, connections: s.connections }) },
            h("b", {}, s.name), h("div", { class: "hint" }, s.connections.map(x => x.uri).join("  ·  ")))));
          return;
        }
      }
      setStatus(st, false, T("Zeitüberschreitung beim Login"));
    } catch (e) { setStatus(st, false, e.message); }
  } }, T("Mit Plex anmelden"));
  const nextBtn = h("button", { class: "btn primary", disabled: !connected, onclick: stepNext }, T("Weiter"));
  const n = nav(null); n.lastChild.replaceWith(nextBtn);
  return h("div", {}, h("h1", {}, T("Plex verbinden")), h("p", { class: "lead" }, T("Melde dich bei Plex an oder gib die Server-Adresse und den Token manuell ein.")),
    h("div", { class: "row" }, login), serverList,
    h("label", { class: "f" }, T("… oder manuell")),
    h("label", { class: "f", style: "margin-top:4px" }, T("Adresse (Protokoll · IP / Hostname · Port)")), addr.el,
    h("label", { class: "f" }, T("Token")),
    h("div", { class: "row" }, h("div", { class: "grow" }, token),
      h("button", { class: "btn", onclick: e => connect(e.currentTarget, { url: addr.get(), token: token.value }) }, T("Testen"))),
    st, n);
}

/** Hidden Plex collections: foldable list with the names, show again one by one or all at once. */
/** Sonarr / Radarr call this address when a title is added or imported: p5assets scans right away instead of waiting for the interval. */
function webhookBlock() {
  const box = h("div", { class: "optgroup", style: "margin-top:18px" });
  const draw = async () => {
    let w; try { w = await api("/webhook"); } catch { return; }
    const url = w.path ? location.origin + w.path : "";
    const field = h("input", { type: "text", readonly: true, value: url, style: "width:100%", onfocus: e => e.target.select() });
    const post = async body => { try { await api("/webhook", { json: body }); } catch (e) { toast(e.message, "bad"); } draw(); };
    fill(box, h("label", { class: "opt" }, h("input", { type: "checkbox", checked: w.enabled, onchange: e => post({ enabled: e.target.checked }) }),
      h("div", {}, T("Sonarr/Radarr dürfen einen Scan auslösen (Webhook)"), h("small", {}, T("Neue Titel erscheinen dann sofort, nicht erst beim nächsten Scan nach Intervall. Mehrere Meldungen kurz hintereinander ergeben einen Scan.")))),
      w.enabled ? h("div", { class: "hookbox" }, h("label", { class: "f" }, T("Adresse für Sonarr/Radarr")), field,
        h("div", { class: "row wrap", style: "margin-top:8px" },
          h("button", { class: "btn sm", onclick: async () => { try { await navigator.clipboard.writeText(url); toast(T("Kopiert ✓"), "ok"); } catch { field.select(); toast(T("Bitte mit Strg+C kopieren"), "ok"); } } }, T("Kopieren")),
          h("button", { class: "btn sm", onclick: () => { if (confirm(T("Neuen Schlüssel erzeugen? Die alte Adresse funktioniert dann nicht mehr."))) post({ enabled: true, regenerate: true }); } }, T("Neuer Schlüssel"))),
        h("p", { class: "hint" }, T("In Sonarr/Radarr: Einstellungen → Verbinden → + → Webhook. Als URL diese Adresse eintragen (mit dem Namen oder der IP, unter der Sonarr/Radarr p5assets erreicht), Methode POST, auslösen bei „Beim Import“ und „Beim Hinzufügen“. Der Schlüssel steht in der Adresse: nicht weitergeben."))
        , w.last ? h("p", { class: "hint" }, T("Letzter Aufruf: {0} ({1})", new Date(w.last.at * 1000).toLocaleString(LOCALE), w.last.event)) : null) : null);
  };
  draw();
  return box;
}

/** Backup of the settings (without API keys and tokens) and putting it back. */
function backupBlock() {
  const inp = h("input", { type: "file", accept: ".zip,application/zip", hidden: true, onchange: async () => {
    const f = inp.files[0]; inp.value = ""; if (!f) return;
    if (!confirm(T("Sicherung „{0}“ einspielen? Einstellungen, Vorlagen, Looks und „Später suchen“ werden damit ergänzt oder überschrieben. API-Schlüssel und Tokens bleiben, wie sie sind.", f.name))) return;
    const fd = new FormData(); fd.append("file", f);
    try {
      const r = await api("/backup/restore", { method: "POST", body: fd });
      toast(T("Sicherung eingespielt ✓ ({0} Vorlagen, {1} Looks)", r.presets, r.looks), "ok");
      setTimeout(() => location.reload(), 1200);
    } catch (e) { toast(e.message, "bad"); }
  } });
  return h("div", { class: "optgroup", style: "margin-top:18px" }, h("label", { class: "f" }, T("Sicherung")),
    h("p", { class: "hint", style: "margin-top:0" }, T("Eine ZIP-Datei mit deinen Einstellungen, Vorlagen und gespeicherten Looks des Poster-Builders. API-Schlüssel und Tokens sind nicht enthalten, die Poster liegen im Assets-Ordner.")),
    h("div", { class: "row wrap" }, h("a", { class: "btn sm", href: "/api/backup", download: "" }, icon("download", 15), T("Sicherung herunterladen")),
      h("button", { class: "btn sm", onclick: () => inp.click() }, icon("upload", 15), T("Sicherung einspielen …")),
      h("button", { class: "btn sm", onclick: () => diagPage() }, icon("terminal", 15), T("Diagnose öffnen"))), inp);
}

function hiddenCollections() {
  const box = h("div");
  const load = async () => {
    let list; try { list = (await api("/collections/hidden")).hidden; } catch { return; }
    const show = async ids => { for (const id of ids) await api("/collections/hidden", { json: { id, hidden: false } }); await loadState(); load(); };
    if (!list.length) return fill(box);
    fill(box, h("details", { class: "impgroup", style: "margin-top:16px" },
      h("summary", {}, h("b", {}, pl(list.length, "ausgeblendete Collection", "ausgeblendete Collections"))),
      h("div", { class: "hint", style: "padding:0 14px" }, T("Diese Collections erscheinen nicht in der Vorschau und im Import.")),
      list.map(x => h("div", { class: "opt compact", style: "margin:0;border-radius:0;border-width:1px 0 0" },
        h("div", { class: "grow" }, x.gone ? T("Collection nicht mehr vorhanden") : x.title, h("small", {}, x.gone ? x.id : pl(x.count, "Film", "Filme"))),
        h("button", { class: "btn sm", onclick: () => show([x.id]) }, x.gone ? T("Entfernen") : T("Einblenden")))),
      list.length > 1 ? h("div", { style: "padding:10px 14px" }, h("button", { class: "btn sm", onclick: () => show(list.map(x => x.id)) }, T("Alle einblenden"))) : null));
  };
  load();
  return box;
}

function wLibs(nav, c) {
  const libs = c.libraries.map(l => ({ ...l }));
  const intervals = [[0, T("Nur manuell")], [15, T("alle 15 Minuten")], [60, T("stündlich")], [360, T("alle 6 Stunden")], [1440, T("täglich")]];
  return h("div", {}, h("h1", {}, T("Bibliotheken")), h("p", { class: "lead" }, T("Welche Plex-Bibliotheken sollen überwacht werden?")),
    libs.length ? libs.map(l => h("label", { class: "opt" }, h("input", { type: "checkbox", checked: l.enabled, onchange: e => { l.enabled = e.target.checked; savePatch({ libraries: libs }); } }),
      h("div", {}, l.title, h("small", {}, l.type === "movie" ? T("Filme") : T("Serien"))))) : h("div", { class: "status bad" }, T("Keine Film-/Serienbibliotheken gefunden.")),
    h("label", { class: "f" }, T("Automatischer Scan")),
    h("select", { onchange: e => savePatch({ scan_interval_minutes: +e.target.value }) },
      intervals.map(([v, l]) => h("option", { value: v, selected: c.scan_interval_minutes === v }, l))),
    h("label", { class: "opt", style: "margin-top:14px" }, h("input", { type: "checkbox", checked: c.upcoming.enabled !== false, onchange: e => savePatch({ upcoming: { enabled: e.target.checked } }).then(loadUpcoming) }),
      h("div", {}, T("„Bald erscheinend“ über der Liste zeigen"), h("small", {}, T("Titel aus Sonarr/Radarr, die bald erscheinen und noch kein Poster haben, mit Vorschau und Terminen")))),
    h("label", { class: "f" }, T("Wie viele Tage im Voraus")),
    h("input", { type: "number", min: 1, max: 365, value: c.upcoming.days || 60, style: "width:120px", onchange: e => savePatch({ upcoming: { days: +e.target.value || 60 } }).then(loadUpcoming) }),
    h("label", { class: "f" }, T("Höchstens so viele Titel")),
    h("input", { type: "number", min: 1, max: 60, value: c.upcoming.limit || 24, style: "width:120px", onchange: e => savePatch({ upcoming: { limit: +e.target.value || 24 } }).then(loadUpcoming) }),
    hiddenCollections(),
    webhookBlock(),
    backupBlock(),
    h("p", { class: "hint" }, T("p5assets gleicht Plex, Sonarr/Radarr und die Assets-Ordner im Hintergrund ab und aktualisiert die Liste der fehlenden Poster. Dabei wird nichts heruntergeladen oder verändert.")),
    nav());
}

function wArr(nav, c) {
  const list = c.arr.map(a => ({ ...a }));
  const box = h("div");
  const persist = () => savePatch({ arr: list });
  function draw() {
    fill(box, list.map((a, i) => {
      const example = a.kind === "sonarr" ? "8989" : "7878";
      const name = h("input", { type: "text", value: a.name, placeholder: T("Name, z. B. Sonarr 4K"), onchange: e => { a.name = e.target.value; persist(); } });
      const addr = urlFields(a.url, example, () => { a.url = addr.get(); persist(); });
      const key = h("input", { type: "password", value: a.api_key, placeholder: T("API-Key (Einstellungen → Allgemein)"), onchange: e => { a.api_key = e.target.value; persist(); } });
      const st = statusEl();
      return h("div", { class: "apirow" },
        h("div", { class: "row" }, h("h3", { class: "grow" }, a.kind === "sonarr" ? T("Sonarr") : T("Radarr")),
          h("button", { class: "btn sm danger", onclick: () => { list.splice(i, 1); persist(); draw(); } }, T("Entfernen"))),
        h("label", { class: "f" }, T("Name")), name, h("label", { class: "f" }, T("Adresse (Protokoll · IP / Hostname · Port)")), addr.el, h("label", { class: "f" }, T("API-Key")), key,
        h("label", { class: "opt", style: "margin-top:12px" }, h("input", { type: "checkbox", checked: !!a.hide_unmonitored, onchange: e => { a.hide_unmonitored = e.target.checked; persist(); } }),
          h("div", {}, T("Nicht überwachte Titel ausblenden"), h("small", {}, T("Nur Titel anzeigen, die in {0} überwacht werden", a.kind === "sonarr" ? "Sonarr" : "Radarr")))),
        h("div", { class: "row", style: "margin-top:10px" }, h("button", { class: "btn", onclick: async e => {
          const btn = e.currentTarget;
          a.name = name.value; a.url = addr.get(); a.api_key = key.value; await persist();
          try { const r = await busy(btn, () => api("/arr/test", { json: { id: a.id, kind: a.kind, url: a.url, api_key: a.api_key } })); setStatus(st, true, `${r.app} ${r.version}`); }
          catch (err) { setStatus(st, false, err.message); }
        } }, T("Testen")), st));
    }));
  }
  const add = kind => { const n = list.filter(x => x.kind === kind).length; list.push({ id: uid("a"), kind, name: (kind === "sonarr" ? T("Sonarr") : T("Radarr")) + (n ? " " + (n + 1) : ""), url: "", api_key: "" }); draw(); };
  draw();
  return h("div", {}, h("h1", {}, T("Sonarr & Radarr")),
    h("p", { class: "lead" }, T("Optional: Mit Sonarr und Radarr kennt p5assets auch Titel und Staffeln, die noch nicht in Plex sind – und kann dafür schon Poster ablegen. Du kannst beliebig viele Instanzen hinzufügen (z. B. HD und 4K). Ein leeres Portfeld nutzt den Beispielport.")),
    box, h("div", { class: "row wrap" }, h("button", { class: "btn", onclick: () => add("sonarr") }, T("＋ Sonarr")), h("button", { class: "btn", onclick: () => add("radarr") }, T("＋ Radarr"))),
    nav());
}

/** Priority list of poster languages for one world: drag to reorder, arrows, remove, add from a dropdown. */
function langList(w, persist) {
  const byCode = Object.fromEntries(S.langs.map(l => [l.code, l]));
  const fmt = code => { const l = byCode[code]; if (!l) return code; return code === "xx" ? T("Textless (No Text)") : l.native && l.native !== l.name ? `${l.name} (${l.native})` : l.name; };
  const box = h("div", { class: "langlist" });
  let dragFrom = null;
  const move = (from, to) => { if (to < 0 || to >= w.languages.length || from === to) return; const [x] = w.languages.splice(from, 1); w.languages.splice(to, 0, x); persist(); draw(); };
  function draw() {
    const add = h("select", { onchange: e => { if (e.target.value) { w.languages.push(e.target.value); persist(); draw(); } } },
      h("option", { value: "" }, T("＋ Sprache hinzufügen")), S.langs.filter(l => !w.languages.includes(l.code)).map(l => h("option", { value: l.code }, `${l.code} • ${fmt(l.code)}`)));
    fill(box, w.languages.map((code, i) => {
      const row = h("div", { class: "langrow", draggable: true,
        ondragstart: e => { dragFrom = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", code); row.classList.add("dragging"); },
        ondragend: () => row.classList.remove("dragging"),
        ondragover: e => { if (dragFrom !== null) { e.preventDefault(); row.classList.add("over"); } },
        ondragleave: () => row.classList.remove("over"),
        ondrop: e => { e.preventDefault(); row.classList.remove("over"); if (dragFrom !== null) { const f = dragFrom; dragFrom = null; move(f, i); } } },
        h("span", { class: "grip", title: T("Ziehen zum Sortieren") }, "⠿"), h("span", { class: "num" }, i + 1),
        h("span", { class: "lname" }, h("b", {}, code), " • ", fmt(code)),
        h("button", { class: "btn sm ghost", title: T("Nach oben"), disabled: i === 0, onclick: () => move(i, i - 1) }, "▲"),
        h("button", { class: "btn sm ghost", title: T("Nach unten"), disabled: i === w.languages.length - 1, onclick: () => move(i, i + 1) }, "▼"),
        h("button", { class: "btn sm ghost danger", title: T("Entfernen"), onclick: () => { w.languages.splice(i, 1); persist(); draw(); } }, "✕"));
      return row;
    }), w.languages.length ? null : h("div", { class: "hint" }, T("Keine Sprache gewählt – die Online-Suche zeigt dann alles ungeordnet.")), add);
  }
  draw();
  return box;
}

function wWorlds(nav, c) {
  const worlds = c.worlds.map(w => ({ ...w }));
  const persist = () => savePatch({ worlds });
  const checks = [];
  const mkOpt = (key, title, sub) => h("label", { class: "opt" }, h("input", { type: "checkbox", checked: c.assets[key], onchange: e => savePatch({ assets: { [key]: e.target.checked } }) }), h("div", {}, title, h("small", {}, sub)));

  const worldCard = (w, i) => {
    const name = h("input", { type: "text", value: w.name, onchange: async e => { w.name = e.target.value; await persist(); drawWiz(); } });
    const path = h("input", { type: "text", value: w.assets_path, onchange: e => { w.assets_path = e.target.value; persist(); check(); } });
    // all worlds side by side: planet + name, the chosen one lights up and the world card takes over its colour
    const hue = h("div", { class: "worldpick", role: "radiogroup", "aria-label": T("Farbe der Welt") }, WORLD_THEMES.map(t =>
      h("button", { type: "button", class: "wp" + (w.hue === t.hue ? " on" : ""), role: "radio", "aria-checked": w.hue === t.hue ? "true" : "false", title: T(t.name),
        style: `--c:hsl(${t.hue} ${t.sat}% ${t.lit}%)`, onclick: async () => { w.hue = t.hue; await persist(); drawWiz(); } },
        planetSvg(t.hue, 40), T(t.name))));
    const st = statusEl(), fsBox = h("div");
    const check = async () => {
      const r = await api("/path/check", { json: { path: path.value } });
      if (!r.exists) setStatus(st, false, T("Ordner existiert nicht (im Container gemountet?)"));
      else if (!r.writable) setStatus(st, false, T("Ordner ist nicht beschreibbar"));
      else setStatus(st, true, T("Ordner bereit ({0})", pl(r.entries, "Eintrag", "Einträge")));
      return r.exists && r.writable;
    };
    checks.push(async () => { w.assets_path = path.value; w.name = name.value; return check(); });
    // where the posters of the Plex collections go (Kometa names a folder like the collection in it): found by itself, or given here
    const colSt = h("div", { class: "hint", style: "margin:4px 0 0" });
    const showCol = async () => {
      try { const r = await api("/collections-dir?world=" + encodeURIComponent(w.id)); colSt.textContent = r.path ? T("Collection-Ordner: {0}", r.path) : T("Kein Collection-Ordner gefunden: Lege im Assets-Ordner einen Ordner „Collections“ an oder gib den Pfad an."); } catch { colSt.textContent = ""; }
    };
    const colDir = h("input", { type: "text", value: w.collections_dir || "", placeholder: T("leer = Ordner „Collections“ im Assets-Ordner"), onchange: async e => { w.collections_dir = e.target.value.trim(); await persist(); showCol(); } });
    setTimeout(showCol, 0);
    const browse = async p => {
      try {
        const r = await api("/fs?path=" + encodeURIComponent(p));
        path.value = r.path; w.assets_path = r.path; persist();
        fill(fsBox, h("div", { class: "fs" }, h("div", { onclick: () => browse(r.parent) }, "⬑ .."), r.dirs.map(d => h("div", { onclick: () => browse(r.path.replace(/\/$/, "") + "/" + d) }, icon("folder", 14), " " + d))));
        check();
      } catch (e) { setStatus(st, false, e.message); }
    };
    if (w.assets_path) check();
    return h("div", { class: "apirow w hue", style: `--c:${worldColor(w)};${hueVars(w)}` },
      h("div", { class: "row" }, h("span", { class: "swatch" }), h("h3", { class: "grow" }, T("Welt "), i + 1),
        worlds.length > 1 ? h("button", { class: "btn sm danger", onclick: async () => { worlds.splice(i, 1); await persist(); drawWiz(); } }, T("Entfernen")) : null),
      h("label", { class: "f" }, T("Name")), name,
      h("label", { class: "f" }, T("Farbe")), hue,
      h("label", { class: "f" }, T("Assets-Ordner (im Container)")),
      h("div", { class: "row" }, h("div", { class: "grow" }, path), h("button", { class: "btn", onclick: () => browse(path.value || "/") }, icon("folder", 16), T(" Durchsuchen"))),
      fsBox, st,
      h("label", { class: "f" }, T("Collection-Ordner (Poster der Plex-Collections)")), colDir, colSt,
      h("label", { class: "opt", style: "margin-top:14px" }, h("input", { type: "checkbox", checked: w.mirror_coming_soon !== false, onchange: e => { w.mirror_coming_soon = e.target.checked; persist(); } }),
        h("div", {}, T("Coming-Soon-Poster auch im echten Film-Ordner ablegen"), h("small", {}, T("Gilt nur für Ordner mit {edition-Coming Soon}. Andere Editionen wie {edition-black&white} bleiben getrennt.")))),
      h("label", { class: "f" }, T("Bevorzugte Sprache der Poster (Reihenfolge = Priorität)")), langList(w, persist));
  };

  const next = async () => {
    if (worlds.some(w => !w.name.trim())) return toast(T("Jede Welt braucht einen Namen"), "bad");
    const res = await Promise.all(checks.map(f => f()));
    if (res.some(ok => !ok)) return toast(T("Mindestens ein Assets-Ordner ist nicht erreichbar oder nicht beschreibbar"), "bad");
    await persist(); await loadState(); stepNext();
  };
  return h("div", {}, h("h1", {}, T("Welten & Assets-Ordner")),
    h("p", { class: "lead" }, T("Eine Welt ist eine getrennte Sammlung mit eigenem Assets-Ordner und eigener Farbe – z. B. „HD“ und „4K“. Für ein einfaches Setup reicht eine Welt. Jeder Ordner muss im Container eingebunden sein (Unraid: „Add another Path“). Bei mehreren Welten ordnest du Bibliotheken und Sonarr/Radarr im nächsten Schritt zu.")),
    worlds.map(worldCard),
    h("button", { class: "btn", onclick: async () => { worlds.push({ id: uid("w"), name: T("Welt {0}", worlds.length + 1), assets_path: "/assets" }); await persist(); await loadState(); drawWiz(); } }, T("＋ Weitere Welt")),
    h("label", { class: "f" }, T("Struktur")),
    mkOpt("asset_folders", T("Ein Ordner pro Titel (asset_folders: true)"), T("Ordner/poster.jpg, Ordner/Season01.jpg – Kometa-Standard")),
    mkOpt("convert_to_jpg", T("PNG/WebP immer nach JPG konvertieren"), T("Standardmäßig bleiben JPG und PNG unverändert")),
    mkOpt("ignore_specials", T("Specials (Season00) nicht überwachen"), T("Fehlende Specials-Poster werden dann ignoriert")),
    mkOpt("provider_ids", T("Provider-ID in neuen Ordnernamen ([tmdb-123])"), T("Nur nötig, wenn Kometa fehlende Medienordner über die TMDb/TVDB/IMDb-ID zuordnet. Bestehende Ordner bleiben unverändert.")),
    nav(next));
}

/** Assignment with bubbles: chips (libraries / Sonarr / Radarr instances) are dragged from their source bubble into a world bubble. */
function wAssign(nav, c) {
  const worlds = c.worlds;
  const libs = c.libraries.map(l => ({ ...l }));
  const arr = c.arr.map(a => ({ ...a }));
  const chips = [
    ...libs.filter(l => l.enabled).map(l => ({ id: "lib:" + l.key, kind: "plex", obj: l, label: l.title, sub: l.type === "movie" ? T("Filme") : T("Serien") })),
    ...arr.map(a => ({ id: "arr:" + a.id, kind: a.kind, obj: a, label: a.name || (a.kind === "sonarr" ? T("Sonarr") : T("Radarr")), sub: a.url ? a.url.replace(/^https?:\/\//, "") : "" })),
  ];
  const sources = [["plex", T("Plex"), T("Bibliotheken")], ["sonarr", T("Sonarr"), T("Instanzen")], ["radarr", T("Radarr"), T("Instanzen")]];
  const placed = ch => !!ch.obj.world_set && worlds.some(w => w.id === ch.obj.world);
  let picked = null, dragged = null;
  const persist = () => {
    for (const ch of chips) if (!placed(ch)) ch.obj.world = worlds[0].id;
    savePatch({ libraries: libs, arr });
  };
  const place = (ch, worldId) => { ch.obj.world_set = true; ch.obj.world = worldId; picked = dragged = null; persist(); draw(); };
  const back = ch => { ch.obj.world_set = false; ch.obj.world = worlds[0].id; picked = dragged = null; persist(); draw(); };

  const chipEl = ch => h("div", { class: "chip2" + (picked === ch ? " picked" : ""), draggable: true, title: T("Ziehen oder antippen"),
    ondragstart: e => { dragged = ch; e.dataTransfer.setData("text/plain", ch.id); e.dataTransfer.effectAllowed = "move"; },
    onclick: e => { e.stopPropagation(); picked = picked === ch ? null : ch; draw(); } },
    ch.label, ch.sub ? h("small", {}, ch.sub) : null);

  const dropOn = (el, onDrop, accepts) => {
    el.addEventListener("dragover", e => { if (dragged && accepts(dragged)) { e.preventDefault(); el.classList.add("over"); } });
    el.addEventListener("dragleave", () => el.classList.remove("over"));
    el.addEventListener("drop", e => { e.preventDefault(); el.classList.remove("over"); if (dragged && accepts(dragged)) onDrop(dragged); });
    el.addEventListener("click", () => { if (picked && accepts(picked)) onDrop(picked); });
  };

  const srcRow = h("div", { class: "srcrow" }), worldRow = h("div", { class: "worldrow" });
  function draw() {
    fill(srcRow, sources.map(([kind, title, sub]) => {
      const mine = chips.filter(ch => ch.kind === kind);
      if (!mine.length) return null;
      const open = mine.filter(ch => !placed(ch));
      const b = h("div", { class: "bubble target", title: T("Hierher zurückziehen") },
        h("h4", {}, title, h("small", { style: "text-transform:none;letter-spacing:0" }, `  ${sub}`)),
        open.length ? h("div", { class: "chips2" }, open.map(chipEl)) : h("div", { class: "hintline" }, T("Alles zugeordnet")));
      dropOn(b, back, ch => ch.kind === kind && placed(ch));
      return b;
    }));
    fill(worldRow, worlds.map(w => {
      const mine = chips.filter(ch => placed(ch) && ch.obj.world === w.id);
      const b = h("div", { class: "bubble world target hue", style: hueVars(w), title: T("Hier ablegen") },
        h("h4", {}, w.name, h("small", { style: "text-transform:none;letter-spacing:0;color:var(--muted)" }, `  ${w.assets_path}`)),
        mine.length ? h("div", { class: "chips2" }, mine.map(chipEl)) : h("div", { class: "hintline" }, T("Chips hier hineinziehen")));
      dropOn(b, ch => place(ch, w.id), () => true);
      return b;
    }));
  }
  draw();
  const unplaced = () => chips.filter(ch => !placed(ch)).length;
  const next = () => {
    if (unplaced() && !confirm(TP(unplaced(), "Ein Eintrag ist noch nicht zugeordnet und landet in „{1}“. Fortfahren?", "{0} Einträge sind noch nicht zugeordnet und landen in „{1}“. Fortfahren?", worlds[0].name))) return;
    persist(); stepNext();
  };
  return h("div", {}, h("h1", {}, T("Zuordnung")),
    h("p", { class: "lead" }, T("Ziehe Bibliotheken und Instanzen aus den Quellen in die Welt, in der sie erscheinen sollen. Antippen geht auch: erst den Eintrag, dann die Welt. Nicht zugeordnete Einträge landen in der ersten Welt.")),
    h("label", { class: "f" }, T("Quellen")), srcRow, h("label", { class: "f" }, T("Welten")), worldRow, nav(next));
}

function wApis(nav, c) {
  const a = c.apis;
  const row = (id, name, url, extra) => {
    const key = h("input", { type: "password", value: a[id], placeholder: T("API-Key") });
    const pin = extra ? h("input", { type: "password", value: a.tvdb_pin, placeholder: T("PIN (nur bei Subscriber-Keys)"), style: "margin-top:8px" }) : null;
    const st = statusEl();
    const persist = () => savePatch({ apis: { [id]: key.value, ...(pin ? { tvdb_pin: pin.value } : {}) } });
    key.onchange = persist; if (pin) pin.onchange = persist;
    return h("div", { class: "apirow" }, h("h3", {}, name), h("div", { class: "hint" }, h("a", { href: url, target: "_blank", rel: "noopener" }, T("Key anfordern ↗"))),
      h("div", { class: "row" }, h("div", { class: "grow" }, key, pin), h("button", { class: "btn", onclick: async e => {
        const btn = e.currentTarget;
        await persist();
        try { await busy(btn, () => api("/test/" + id, { json: { key: key.value, pin: pin ? pin.value : "" } })); setStatus(st, true, T("Funktioniert")); }
        catch (err) { setStatus(st, false, err.message); }
      } }, T("Testen"))), st);
  };
  return h("div", {}, h("h1", {}, T("Poster-Quellen")), h("p", { class: "lead" }, T("Optional: Mit API-Keys kann p5assets fehlende Poster direkt online suchen. Du kannst diesen Schritt überspringen.")),
    row("tmdb", T("TMDb"), "https://www.themoviedb.org/settings/api"),
    row("tvdb", T("TheTVDB"), "https://thetvdb.com/dashboard/account/apikey", true),
    row("fanart", "fanart.tv", "https://fanart.tv/get-an-api-key/"),
    h("p", { class: "hint" }, T("Die bevorzugte Sprache der Poster stellst du pro Welt unter „Welten“ ein.")),
    nav(null, T("Weiter")));
}

/** Notifications after a scan: Discord, Telegram, ntfy. Only three events are reported (see the text), no further options. */
function wNotify(nav, c) {
  const n = c.notify;
  const field = (ch, key, label, opts = {}) => {
    const inp = h("input", { type: opts.secret ? "password" : "text", value: n[ch][key] || "", placeholder: opts.ph || "", autocomplete: "off", onchange: () => savePatch({ notify: { [ch]: { [key]: inp.value.trim() } } }) });
    return [h("label", { class: "f" }, label), inp];
  };
  const card = (ch, name, how, fields) => {
    const st = statusEl();
    const state = h("span", { class: "state" }, n[ch].enabled ? T("An") : T("Aus"));
    const on = h("input", { type: "checkbox", checked: !!n[ch].enabled, onchange: e => {
      const sw = e.target.closest(".switch"); state.textContent = e.target.checked ? T("An") : T("Aus"); sw.classList.toggle("on", e.target.checked);
      savePatch({ notify: { [ch]: { enabled: e.target.checked } } });
    } });
    const test = h("button", { class: "btn", onclick: async e => {
      const btn = e.currentTarget;
      for (const i of btn.closest(".apirow").querySelectorAll("input")) i.dispatchEvent(new Event("change"));      // save what was typed last
      try { await new Promise(r => setTimeout(r, 250)); await busy(btn, () => api("/notify/test", { json: { channel: ch } })); setStatus(st, true, T("Testnachricht gesendet – schau in deinen Kanal")); }
      catch (err) { setStatus(st, false, err.message); }
    } }, T("Testnachricht senden"));
    return h("div", { class: "apirow" }, h("div", { class: "row" }, h("h3", { class: "grow" }, name), h("label", { class: "switch" + (n[ch].enabled ? " on" : ""), title: T("Kanal ein- oder ausschalten") }, state, on, h("i"))),
      h("details", { class: "how" }, h("summary", {}, T("So richtest du es ein")), h("div", { class: "hint" }, how)),
      fields, h("div", { class: "row", style: "margin-top:12px" }, test), st);
  };
  return h("div", {}, h("h1", {}, T("Benachrichtigungen")),
    h("p", { class: "lead" }, T("Optional: p5assets meldet sich nach einem Scan, wenn es etwas Neues gibt. Du kannst diesen Schritt überspringen und später in den Einstellungen nachholen.")),
    h("div", { class: "status ok", style: "display:block;font-size:13px;line-height:1.7" }, T("Es gibt drei Anlässe: "),
      h("b", {}, T("① neue Titel in „In Plex, Poster fehlt“")), T(" (Coming-Soon-Titel sind markiert, alles in einer Nachricht), "), h("b", {}, T("② Fehler beim Scan")),
      T(" (einmal pro Fehler) und "), h("b", {}, T("③ Titel, die jetzt erschienen sind und noch kein Poster haben")), T(". Beim ersten Scan merkt sich p5assets nur den Ausgangsstand und schickt nichts.")),
    h("label", { class: "opt" }, h("input", { type: "checkbox", checked: n.on_release !== false, onchange: e => savePatch({ notify: { on_release: e.target.checked } }) }),
      h("div", {}, T("Melden, wenn ein Titel erschienen ist und noch kein Poster hat"), h("small", {}, T("Gilt für Titel, die Sonarr/Radarr kennen und die bisher als „noch nicht erschienen“ galten.")))),
    card("discord", T("Discord"), T("Server-Einstellungen → Integrationen → Webhooks → „Neuer Webhook“ → „Webhook-URL kopieren“ und hier einfügen."),
      field("discord", "webhook", T("Webhook-URL"), { secret: true, ph: "https://discord.com/api/webhooks/…" })),
    card("telegram", T("Telegram"), T("Schreibe dem @BotFather „/newbot“ und folge den Fragen: du bekommst den Bot-Token. Schreibe deinem neuen Bot eine Nachricht und rufe https://api.telegram.org/bot<TOKEN>/getUpdates auf: die Zahl bei „chat“ → „id“ ist deine Chat-ID."),
      [field("telegram", "token", T("Bot-Token"), { secret: true, ph: "123456:ABC…" }), field("telegram", "chat_id", T("Chat-ID"), { ph: "z. B. 123456789" })]),
    card("ntfy", "ntfy", T("Installiere die ntfy-App, abonniere ein eigenes, schwer zu erratendes Topic und trage es hier ein. Eigener Server: Adresse ändern; geschütztes Topic: Zugangs-Token eintragen."),
      [field("ntfy", "url", T("Server"), { ph: "https://ntfy.sh" }), field("ntfy", "topic", T("Topic"), { ph: "z. B. p5assets-mein-geheimes-topic" }), field("ntfy", "token", T("Zugangs-Token (optional)"), { secret: true })]),
    h("div", { class: "apirow" }, h("h3", {}, T("Link in der Nachricht (optional)")),
      h("div", { class: "hint" }, T("Adresse, unter der du p5assets im Heimnetz erreichst – wird als Link an die Nachricht gehängt.")),
      h("input", { type: "text", value: n.base_url || "", placeholder: "http://192.168.1.10:8484", onchange: e => savePatch({ notify: { base_url: e.target.value.trim() } }) })),
    nav(null, T("Weiter")));
}

function wDone() {
  return h("div", { style: "text-align:center" }, h("div", { class: "big term" }, "$ ready_"), h("h1", {}, T("Alles bereit!")),
    h("p", { class: "lead" }, T("p5assets scannt jetzt deine Bibliotheken und zeigt dir, was fehlt.")),
    h("button", { class: "btn primary", onclick: async () => { await api("/onboarding/finish", { method: "POST" }); await loadState(); S.filter = DEFAULT_FILTER; dashboard(); } }, T("Scan starten")),
    h("div", { style: "margin-top:16px" }, h("button", { class: "btn ghost", onclick: stepPrev }, T("Zurück"))));
}

/* ------------------------------------------- pull to refresh (home-screen app) --- */
// An app added to the iPhone/iPad home screen has no browser pull-to-refresh: pulling down at the top reloads the page instead.
(function pullToRefresh() {
  const bar = h("div", { id: "ptr" }, T("↓ Zum Aktualisieren ziehen"));
  document.body.appendChild(bar);
  let y0 = null, dist = 0;
  const THRESHOLD = 90;
  const blocked = t => t.closest && t.closest(".drawer, .modalwrap, textarea, input, select");
  addEventListener("touchstart", e => { y0 = (window.scrollY <= 0 && e.touches.length === 1 && !blocked(e.target)) ? e.touches[0].clientY : null; dist = 0; }, { passive: true });
  addEventListener("touchmove", e => {
    if (y0 == null) return;
    dist = e.touches[0].clientY - y0;
    if (dist <= 0 || window.scrollY > 0) { bar.style.transform = ""; return; }
    const d = Math.min(dist / 2, THRESHOLD + 20);
    bar.style.transform = `translateY(${d}px)`;
    bar.textContent = d >= THRESHOLD / 2 + 10 ? T("↑ Loslassen zum Aktualisieren") : T("↓ Zum Aktualisieren ziehen");
  }, { passive: true });
  addEventListener("touchend", () => {
    if (y0 != null && dist / 2 >= THRESHOLD / 2 + 10) { bar.textContent = T("Lade neu …"); location.reload(); }
    bar.style.transform = ""; y0 = null; dist = 0;
  }, { passive: true });
})();

initKeys();
boot();
