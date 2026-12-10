#!/usr/bin/env node
// Scans stories/<Story>/chapters/chapter-N.md and writes stories.json.
// Zero dependencies. Usage: node scripts/build-manifest.mjs [rootDir] [outFile]
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] || ".");
const outFile = resolve(process.argv[3] || join(root, "stories.json"));
const storiesDir = join(root, "stories");
const WPM = 230;

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const countWords = (md) =>
  (md.replace(/^#.*$/gm, "").replace(/[*_>#`-]/g, " ").match(/[\p{L}\p{N}'’]+/gu) || []).length;

function chapterTitle(md, n) {
  const m = md.match(/^#\s+(.+)$/m);
  if (!m) return `Chapter ${n}`;
  // "Chapter 1 — The X" | "Chapter 1: The X" | "Chapter 1 - The X"
  const t = m[1].trim().replace(/^chapter\s+\d+\s*[—–:\-.]\s*/i, "").trim();
  return t || `Chapter ${n}`;
}

async function exists(p) { try { await stat(p); return true; } catch { return false; } }

async function main() {
  const entries = await readdir(storiesDir, { withFileTypes: true });
  const stories = [];

  for (const e of entries.filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const folder = e.name;
    const chDir = join(storiesDir, folder, "chapters");
    if (!(await exists(chDir))) continue;

    const files = (await readdir(chDir))
      .map((f) => ({ f, m: f.match(/^chapter-(\d+)\.md$/i) }))
      .filter((x) => x.m)
      .map((x) => ({ file: x.f, n: Number(x.m[1]) }))
      .sort((a, b) => a.n - b.n);
    if (!files.length) continue;

    let meta = {};
    const metaPath = join(storiesDir, folder, "meta.json");
    if (await exists(metaPath)) {
      try { meta = JSON.parse(await readFile(metaPath, "utf8")); }
      catch (err) { console.warn(`! invalid meta.json in ${folder}: ${err.message}`); }
    }

    const chapters = [];
    let firstPara = "";
    for (const { file, n } of files) {
      const md = await readFile(join(chDir, file), "utf8");
      const words = countWords(md);
      chapters.push({ n, title: chapterTitle(md, n), file: `stories/${folder}/chapters/${file}`, words, minutes: Math.max(1, Math.round(words / WPM)) });
      if (!firstPara) {
        firstPara = md.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith("#")) || "";
      }
    }

    const totalWords = chapters.reduce((s, c) => s + c.words, 0);
    let excerpt = firstPara.replace(/[*_]/g, "");
    if (excerpt.length > 220) excerpt = excerpt.slice(0, 217).replace(/\s+\S*$/, "") + "…";

    stories.push({
      slug: meta.slug || slugify(folder),
      title: meta.title || folder,
      folder,
      genres: Array.isArray(meta.genres) ? meta.genres : [],
      synopsis: meta.synopsis || excerpt,
      author: meta.author || "",
      chapters,
      totalWords,
      minutes: Math.max(1, Math.round(totalWords / WPM)),
    });
  }

  const manifest = { generatedAt: new Date().toISOString(), count: stories.length, stories };
  await writeFile(outFile, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`✓ ${stories.length} stories, ${stories.reduce((s, x) => s + x.chapters.length, 0)} chapters → ${outFile}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
