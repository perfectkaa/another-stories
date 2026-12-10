import { render } from "./markdown.js";

/* ============ State & storage ============ */
const KEY_SETTINGS = "reader:settings";
const KEY_PROGRESS = "reader:progress";
const DEFAULTS = { theme: null, font: "serif", size: 19, leading: "1.75", width: "68" };

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let settings = { ...DEFAULTS, ...load(KEY_SETTINGS, {}) };
if (!settings.theme) settings.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
// progress: { [slug]: { last: n, read: [n...], pos: { [n]: 0..1 }, at: timestamp } }
let progress = load(KEY_PROGRESS, {});

let manifest = null;
const app = document.getElementById("app");
const crumbs = document.getElementById("crumbs");
const progressBar = document.querySelector("#progress span");

/* ============ Helpers ============ */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
const fmt = (n) => n.toLocaleString("en-US");
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const findStory = (slug) => manifest.stories.find((s) => s.slug === slug);

function hue(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function coverStyle(s) {
  const h = hue(s.slug);
  return `background:linear-gradient(135deg,hsl(${h} 45% 38%),hsl(${(h + 40) % 360} 50% 26%))`;
}
function initials(title) {
  return title.replace(/^(the|a|an)\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function storyProgress(slug) { return progress[slug] || { last: 0, read: [], pos: {}, at: 0 }; }
function markProgress(slug, n, pos) {
  const p = storyProgress(slug);
  p.last = n; p.at = Date.now();
  p.pos = p.pos || {}; p.pos[n] = Math.round(pos * 1000) / 1000;
  if (pos > 0.92 && !p.read.includes(n)) p.read.push(n);
  progress[slug] = p; save(KEY_PROGRESS, progress);
}

function setCrumbs(parts) {
  crumbs.innerHTML = parts.map((p) => (p.href ? `<a href="${p.href}">${esc(p.label)}</a>` : `<span>${esc(p.label)}</span>`))
    .join('<span class="sep">›</span>');
}
function setTitle(t) { document.title = t ? `${t} — Another Stories` : "Another Stories — Reader"; }

/* ============ Settings ============ */
function applySettings() {
  const r = document.documentElement;
  r.dataset.theme = settings.theme;
  r.style.setProperty("--read-size", `${settings.size}px`);
  r.style.setProperty("--read-leading", settings.leading);
  r.style.setProperty("--read-width", `${settings.width}ch`);
  r.style.setProperty("--read-font", settings.font === "sans" ? "var(--sans)" : "var(--serif)");
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(r).getPropertyValue("--bg").trim() || "#faf8f3";
  document.querySelectorAll(".seg[data-setting]").forEach((seg) => {
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.value === String(settings[seg.dataset.setting])));
  });
  document.getElementById("size-val").textContent = settings.size;
  save(KEY_SETTINGS, settings);
}

function initSettings() {
  const panel = document.getElementById("settings");
  const btn = document.getElementById("settings-btn");
  const toggle = (open = panel.hidden) => { panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
  document.addEventListener("click", (e) => { if (!panel.hidden && !panel.contains(e.target)) toggle(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });

  panel.querySelectorAll(".seg[data-setting]").forEach((seg) => {
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      settings[seg.dataset.setting] = b.dataset.value; applySettings();
    });
  });
  document.getElementById("size-down").addEventListener("click", () => { settings.size = Math.max(14, settings.size - 1); applySettings(); });
  document.getElementById("size-up").addEventListener("click", () => { settings.size = Math.min(30, settings.size + 1); applySettings(); });
  applySettings();
}

/* ============ Views ============ */
let libraryQuery = "";
let libraryGenre = "";

function storyCard(s) {
  const p = storyProgress(s.slug);
  const pct = Math.round((p.read.length / s.chapters.length) * 100);
  const badge = p.read.length === s.chapters.length ? "✓ Finished" : p.last ? `Continue Ch. ${p.last}` : "";
  const href = p.last && p.read.length < s.chapters.length ? `#/read/${s.slug}/${p.last}` : `#/story/${s.slug}`;
  return `
    <a class="card" href="${href}" data-slug="${esc(s.slug)}">
      <div class="cover" style="${coverStyle(s)}">${esc(initials(s.title))}</div>
      ${badge ? `<span class="badge">${esc(badge)}</span>` : ""}
      <h3>${esc(s.title)}</h3>
      ${s.genres.length ? `<div class="tags">${s.genres.map((g) => `<span class="tag">${esc(g)}</span>`).join("")}</div>` : ""}
      <p>${esc(s.synopsis)}</p>
      <div class="meta"><span>${s.chapters.length} chapters</span><span>${fmt(s.totalWords)} words</span><span>${mins(s.minutes)}</span></div>
      ${p.read.length ? `<div class="bar" title="${pct}% read"><span style="width:${pct}%"></span></div>` : ""}
    </a>`;
}

function viewLibrary() {
  setTitle(""); setCrumbs([]);
  const genres = [...new Set(manifest.stories.flatMap((s) => s.genres))].sort();
  const recent = manifest.stories
    .filter((s) => { const p = progress[s.slug]; return p && p.last && p.read.length < s.chapters.length; })
    .sort((a, b) => progress[b.slug].at - progress[a.slug].at).slice(0, 3);

  app.innerHTML = `
    <section class="hero">
      <h1>Another Stories</h1>
      <p>${manifest.stories.length} stories · ${fmt(manifest.stories.reduce((n, s) => n + s.chapters.length, 0))} chapters · pick one and start reading</p>
    </section>
    ${recent.length ? `<section class="continue-strip"><h2>Continue reading</h2><div class="grid">${recent.map(storyCard).join("")}</div></section>` : ""}
    <div class="toolbar">
      <input class="search" type="search" placeholder="Search stories or chapters…" value="${esc(libraryQuery)}" aria-label="Search stories">
      ${genres.length ? `<div class="chips">${["", ...genres].map((g) => `<button class="chip${g === libraryGenre ? " active" : ""}" data-genre="${esc(g)}">${esc(g || "All")}</button>`).join("")}</div>` : ""}
    </div>
    <h2 class="section-title">All stories</h2>
    <div class="grid" id="lib-grid"></div>`;

  const grid = document.getElementById("lib-grid");
  const draw = () => {
    const q = libraryQuery.trim().toLowerCase();
    const list = manifest.stories.filter((s) =>
      (!libraryGenre || s.genres.includes(libraryGenre)) &&
      (!q || [s.title, s.synopsis, ...s.genres, ...s.chapters.map((c) => c.title)].join(" ").toLowerCase().includes(q)));
    grid.innerHTML = list.length ? list.map(storyCard).join("") : `<p class="empty">No stories match “${esc(libraryQuery)}”.</p>`;
  };
  const search = app.querySelector(".search");
  search.addEventListener("input", () => { libraryQuery = search.value; draw(); });
  app.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => {
    libraryGenre = c.dataset.genre;
    app.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === c)); draw();
  }));
  draw();
}

function viewStory(slug) {
  const s = findStory(slug);
  if (!s) return viewNotFound(`Story “${slug}” was not found.`);
  setTitle(s.title);
  setCrumbs([{ label: "Library", href: "#/" }, { label: s.title }]);
  const p = storyProgress(slug);
  const resume = p.last || 1;

  app.innerHTML = `
    <section class="story-head">
      <div class="cover" style="${coverStyle(s)};height:120px;margin:0 0 1rem;border-radius:14px">${esc(initials(s.title))}</div>
      <h1>${esc(s.title)}</h1>
      ${s.author ? `<div class="meta">by ${esc(s.author)}</div>` : ""}
      ${s.genres.length ? `<div class="tags">${s.genres.map((g) => `<span class="tag">${esc(g)}</span>`).join("")}</div>` : ""}
      <p class="synopsis">${esc(s.synopsis)}</p>
      <div class="meta"><span>${s.chapters.length} chapters</span><span>${fmt(s.totalWords)} words</span><span>~${mins(s.minutes)} to read</span>
        ${p.read.length ? `<span>${p.read.length}/${s.chapters.length} read</span>` : ""}</div>
      <div class="actions">
        <a class="btn" href="#/read/${s.slug}/${resume}">${p.last ? `Continue · Chapter ${resume}` : "Start reading"}</a>
        ${p.last ? `<a class="btn ghost" href="#/read/${s.slug}/${s.chapters[0].n}">From the beginning</a>` : ""}
        ${p.read.length ? `<button class="btn ghost" id="reset">Reset progress</button>` : ""}
      </div>
    </section>
    <ol class="toc">
      ${s.chapters.map((c) => {
        const done = p.read.includes(c.n), cur = p.last === c.n && !done;
        const pos = p.pos?.[c.n];
        const state = done ? "✓ Read" : cur && pos ? `${Math.round(pos * 100)}%` : "";
        return `<li class="${done ? "done" : ""}${cur ? " current" : ""}"><a href="#/read/${s.slug}/${c.n}">
          <span class="num">${c.n}</span>
          <span class="t"><strong>${esc(c.title)}</strong><small>${fmt(c.words)} words · ${c.minutes} min</small></span>
          <span class="state">${state}</span></a></li>`;
      }).join("")}
    </ol>`;

  app.querySelector("#reset")?.addEventListener("click", () => {
    if (confirm(`Reset reading progress for “${s.title}”?`)) { delete progress[slug]; save(KEY_PROGRESS, progress); viewStory(slug); }
  });
}

const chapterCache = new Map();
async function fetchChapter(file) {
  if (chapterCache.has(file)) return chapterCache.get(file);
  const res = await fetch(encodePath(file));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`);
  const text = await res.text();
  chapterCache.set(file, text);
  return text;
}

let readerCleanup = null;

async function viewReader(slug, n) {
  const s = findStory(slug);
  if (!s) return viewNotFound(`Story “${slug}” was not found.`);
  const idx = s.chapters.findIndex((c) => c.n === n);
  if (idx < 0) return viewNotFound(`Chapter ${n} of “${s.title}” was not found.`);
  const c = s.chapters[idx], prev = s.chapters[idx - 1], next = s.chapters[idx + 1];

  setTitle(`${c.title} · ${s.title}`);
  setCrumbs([{ label: "Library", href: "#/" }, { label: s.title, href: `#/story/${s.slug}` }, { label: `Ch. ${c.n}` }]);
  app.innerHTML = `<p class="loading">Loading chapter…</p>`;

  let md;
  try { md = await fetchChapter(c.file); }
  catch (err) { return viewNotFound(`Could not load this chapter. <code>${esc(err.message)}</code>`, true); }
  if (currentRoute !== location.hash) return; // user navigated away mid-fetch

  // Drop the file's own "# Chapter N — Title" heading; we render a consistent one.
  const body = md.replace(/^\s*#\s+.*\n/, "");
  const navBtn = (ch, cls, label) => ch
    ? `<a class="btn ${cls === "prev" ? "ghost " : ""}${cls}" href="#/read/${s.slug}/${ch.n}" rel="${cls}">${label}</a>`
    : `<span></span>`;

  app.innerHTML = `
    <article class="reader">
      <div class="chapter-label">Chapter ${c.n} of ${s.chapters.length}</div>
      <div class="prose"><h1>${esc(c.title)}</h1></div>
      <div class="chapter-meta">${esc(s.title)} · ${fmt(c.words)} words · ${c.minutes} min read</div>
      <div class="prose">${render(body)}</div>
      ${next ? "" : `<p class="end-note">— The End —</p>`}
      <nav class="chapter-nav" aria-label="Chapter navigation">
        ${navBtn(prev, "prev", "← Previous")}
        <a class="toc-link" href="#/story/${s.slug}">Contents</a>
        ${next ? navBtn(next, "next", "Next →") : `<a class="btn next" href="#/">Library →</a>`}
      </nav>
      <p class="kbd-hint">Tip: use ← / → keys to switch chapters</p>
    </article>
    <button class="to-top" aria-label="Back to top">↑</button>`;

  // Restore position (or start at top)
  const saved = storyProgress(slug).pos?.[c.n] || 0;
  const docH = () => document.documentElement.scrollHeight - innerHeight;
  requestAnimationFrame(() => window.scrollTo(0, saved > 0.02 && saved < 0.98 ? saved * docH() : 0));

  const topbar = document.querySelector(".topbar");
  const toTop = app.querySelector(".to-top");
  toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  let lastY = scrollY, saveTimer = 0;
  const onScroll = () => {
    const h = docH();
    const pos = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 1;
    progressBar.style.width = `${pos * 100}%`;
    topbar.classList.toggle("hide", scrollY > lastY && scrollY > 120);
    toTop.classList.toggle("show", scrollY > 800);
    lastY = scrollY;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => markProgress(slug, c.n, pos), 250);
  };
  const onKey = (e) => {
    if (e.target.closest("input, textarea") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" && prev) location.hash = `#/read/${s.slug}/${prev.n}`;
    if (e.key === "ArrowRight" && next) location.hash = `#/read/${s.slug}/${next.n}`;
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("keydown", onKey);
  markProgress(slug, c.n, saved);
  setTimeout(onScroll, 50);

  // Prefetch the next chapter for instant navigation
  if (next) fetchChapter(next.file).catch(() => {});

  readerCleanup = () => {
    removeEventListener("scroll", onScroll);
    removeEventListener("keydown", onKey);
    clearTimeout(saveTimer);
    topbar.classList.remove("hide");
    progressBar.style.width = "0";
  };
}

function viewNotFound(msg, raw = false) {
  setTitle("Not found");
  setCrumbs([{ label: "Library", href: "#/" }]);
  app.innerHTML = `<div class="error"><p>${raw ? msg : esc(msg)}</p><p><a class="btn" href="#/">Back to library</a></p></div>`;
}

/* ============ Router ============ */
let currentRoute = "";
function route() {
  if (readerCleanup) { readerCleanup(); readerCleanup = null; }
  currentRoute = location.hash;
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [view, slug, n] = parts;
  const isReader = view === "read";
  if (!isReader) window.scrollTo(0, 0);
  if (!view) return viewLibrary();
  if (view === "story" && slug) return viewStory(slug);
  if (isReader && slug) return viewReader(slug, Number(n) || 1);
  viewNotFound("That page does not exist.");
}

/* ============ Boot ============ */
async function boot() {
  initSettings();
  try {
    const res = await fetch("stories.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    manifest = await res.json();
  } catch (err) {
    app.innerHTML = `<div class="error"><p>Could not load <code>stories.json</code> (${esc(err.message)}).</p>
      <p>Run <code>node scripts/build-manifest.mjs</code> and serve the folder over HTTP.</p></div>`;
    return;
  }
  // Support legacy/clean paths redirected from 404.html: ?r=/read/slug/3
  const r = new URLSearchParams(location.search).get("r");
  if (r) { history.replaceState(null, "", location.pathname + "#" + r); }
  addEventListener("hashchange", route);
  route();
}
boot();
