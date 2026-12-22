// Writes the Content-Security-Policy meta tag into every page, with a hash for each inline script.
// Run after editing an inline script: node tools/csp.mjs   (--check fails if a page is out of date)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const worker = new URL(readFileSync(new URL('js/config.js', root), 'utf8').match(/MCP_ENDPOINT = '([^']+)'/)[1]).origin;
const check = process.argv.includes('--check');
let stale = 0;
for (const page of ['index.html', 'for/index.html', 'mcp/index.html']) {
  const file = new URL(page, root);
  const html = readFileSync(file, 'utf8');
  const bare = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');
  const hashes = [...bare.matchAll(/<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const policy = ["default-src 'self'", `script-src 'self' ${[...new Set(hashes)].join(' ')}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", 'font-src https://fonts.gstatic.com',
    "img-src 'self' data: blob:", `connect-src 'self' ${worker}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');
  const next = bare.replace(/(<meta charset="[^"]*"\s*\/?>)\n?/i, `$1\n<meta http-equiv="Content-Security-Policy" content="${policy}">\n`);
  if (!next.includes('Content-Security-Policy')) throw new Error(`${page}: no charset meta to anchor to`);
  if (next === html) continue;
  if (check) { console.error(`${page}: policy is out of date, run node tools/csp.mjs`); stale++; } else { writeFileSync(file, next); console.log(`updated ${page}`); }
}
process.exit(stale ? 1 : 0);
