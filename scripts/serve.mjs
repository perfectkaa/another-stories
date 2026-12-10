#!/usr/bin/env node
// Zero-dependency static server for local preview.
// Usage: node scripts/serve.mjs [port]      (default 3000)
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname, resolve } from "node:path";

const root = resolve(".");
const port = Number(process.argv[2] || process.env.PORT || 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
};

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const file = normalize(join(root, p));
      if (!file.startsWith(root)) { res.writeHead(403); return res.end("Forbidden"); }
      const s = await stat(file).catch(() => null);
      if (!s || !s.isFile()) {
        const nf = await readFile(join(root, "404.html")).catch(() => "Not found");
        res.writeHead(404, { "Content-Type": TYPES[".html"] }); return res.end(nf);
      }
      res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream" });
      res.end(await readFile(file));
    } catch (err) {
      res.writeHead(500); res.end(String(err));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("serve.mjs")) {
  createServer().listen(port, () => console.log(`Reader running at http://localhost:${port}`));
}
