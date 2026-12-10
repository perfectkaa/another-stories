// Smoke test: every chapter in stories.json exists and renders cleanly.
// Usage: node scripts/smoke-test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const { render } = await import(pathToFileURL(path.join(root, 'assets/js/markdown.js')).href);
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'stories.json'), 'utf8'));
const stories = manifest.stories || manifest;

let chapters = 0, failures = 0;
for (const s of stories) {
  for (const c of s.chapters) {
    chapters++;
    const file = c.path || c.file;
    const problems = [];
    if (!file || !fs.existsSync(path.join(root, file))) problems.push('missing file');
    else {
      const html = render(fs.readFileSync(path.join(root, file), 'utf8'));
      if (/<script/i.test(html)) problems.push('script tag in output');
      if (!/<p>/.test(html)) problems.push('no paragraphs');
      if (/\*\*/.test(html)) problems.push('unrendered **');
      if (/\u0000/.test(html)) problems.push('placeholder leak');
    }
    if (problems.length) { failures++; console.error('FAIL', file, problems.join(', ')); }
  }
}
console.log(`stories: ${stories.length}, chapters: ${chapters}, failures: ${failures}`);
process.exit(failures ? 1 : 0);
