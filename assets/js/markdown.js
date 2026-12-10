// Tiny, dependency-free Markdown → HTML renderer for chapter files.
// Supports: # headings, paragraphs, *em* / _em_, **strong**, `code`,
// > blockquotes, ---/*** rules, - / * / 1. lists, hard line breaks.
// All text is HTML-escaped first, so chapter content can never inject markup.

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function inline(text) {
  let s = esc(text);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__(?=\S)([\s\S]*?\S)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, "$1<em>$2</em>");
  s = s.replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, "$1<em>$2</em>");
  // stray, unmatched asterisks (e.g. nested emphasis) are dropped for clean prose
  s = s.replace(/(^|\s)\*(?=\S)|(?<=\S)\*(?=\s|$|[.,;:!?—–)])/g, "$1");
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i]).replace(/&amp;/g, "&")}</code>`);
  return s;
}

export function render(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;

  const isBlank = (l) => /^\s*$/.test(l);
  const isRule = (l) => /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l);
  const isHeading = (l) => /^\s{0,3}#{1,6}\s/.test(l);
  const isQuote = (l) => /^\s{0,3}>/.test(l);
  const isUl = (l) => /^\s{0,3}[-*+]\s+/.test(l);
  const isOl = (l) => /^\s{0,3}\d+[.)]\s+/.test(l);
  const startsBlock = (l) => isBlank(l) || isRule(l) || isHeading(l) || isQuote(l) || isUl(l) || isOl(l);

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }

    if (isRule(line)) { out.push('<hr class="scene-break">'); i++; continue; }

    const h = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`);
      i++; continue;
    }

    if (isQuote(line)) {
      const buf = [];
      while (i < lines.length && isQuote(lines[i])) { buf.push(lines[i].replace(/^\s{0,3}>\s?/, "")); i++; }
      out.push(`<blockquote>${render(buf.join("\n"))}</blockquote>`);
      continue;
    }

    if (isUl(line) || isOl(line)) {
      const ordered = isOl(line);
      const test = ordered ? isOl : isUl;
      const items = [];
      while (i < lines.length && test(lines[i])) {
        let item = lines[i].replace(ordered ? /^\s{0,3}\d+[.)]\s+/ : /^\s{0,3}[-*+]\s+/, "");
        i++;
        while (i < lines.length && !startsBlock(lines[i])) { item += " " + lines[i].trim(); i++; }
        items.push(`<li>${inline(item)}</li>`);
      }
      const start = ordered ? Number(line.match(/\d+/)[0]) : 1;
      out.push(ordered
        ? `<ol${start !== 1 ? ` start="${start}"` : ""}>${items.join("")}</ol>`
        : `<ul>${items.join("")}</ul>`);
      continue;
    }

    const buf = [];
    while (i < lines.length && !startsBlock(lines[i])) { buf.push(lines[i]); i++; }
    const html = buf.map((l, k) => {
      const hard = k < buf.length - 1 && / {2,}$/.test(l);
      return inline(l.trim()) + (hard ? "<br>" : "");
    }).join(" ");
    out.push(`<p>${html}</p>`);
  }
  return out.join("\n");
}
