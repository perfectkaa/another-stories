// HTTP smoke test: starts the local server and fetches every asset and chapter URL
// exactly as the browser would (encoded path segments). Usage: node scripts/http-check.mjs
import { readFileSync } from "node:fs";
import { createServer } from "./serve.mjs";

const PORT = 38765;
const manifest = JSON.parse(readFileSync("stories.json", "utf8"));
const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/"); // same as app.js

const urls = ["/", "/index.html", "/404.html", "/stories.json",
  "/assets/js/app.js", "/assets/js/markdown.js", "/assets/css/reader.css"];
for (const s of manifest.stories) for (const c of s.chapters) urls.push("/" + encodePath(c.file));

// index.html must reference assets that exist
const html = readFileSync("index.html", "utf8");
for (const m of html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)) urls.push("/" + m[1].replace(/^\.?\//, ""));

const server = createServer().listen(PORT, async () => {
  let fail = 0;
  for (const u of [...new Set(urls)]) {
    const res = await fetch(`http://127.0.0.1:${PORT}${u}`);
    if (res.status !== 200) { fail++; console.error("FAIL", res.status, u); }
    else await res.arrayBuffer();
  }
  const bad = await fetch(`http://127.0.0.1:${PORT}/nope`);
  if (bad.status !== 404) { fail++; console.error("FAIL 404 page", bad.status); }
  console.log(`http-check: ${new Set(urls).size} URLs, failures: ${fail}`);
  server.close();
  process.exitCode = fail ? 1 : 0;
});
