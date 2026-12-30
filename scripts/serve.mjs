// Minimal static file server for local preview: `node scripts/serve.mjs [port]`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.argv[2]) || 8000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// Resolve a URL path to a file under ROOT, or null if it escapes ROOT or touches a
// dot-directory (.claude holds credentials) or an 8.3 short name (CLAUDE~1).
// Checks are case-insensitive because NTFS is.
function toFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p.endsWith('/')) p += 'index.html';
  const full = resolve(ROOT, '.' + p);
  const rel = relative(ROOT, full);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  if (rel.split(sep).some((seg) => seg.startsWith('.') || seg.includes('~'))) return null;
  return full;
}

createServer(async (req, res) => {
  try {
    const file = toFile(new URL(req.url, 'http://localhost').pathname);
    if (!file) return res.writeHead(403).end('Forbidden');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' }).end(body);
  } catch (err) {
    if (err instanceof URIError) res.writeHead(400).end('Bad request');
    else res.writeHead(404).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Serving on http://localhost:${PORT}`));
