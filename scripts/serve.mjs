import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApiStatus, generateStudentReply, analyzeStudentQuestion } from './student-llm.mjs';

const repoRoot = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const root = path.join(repoRoot, 'dist');

async function loadLocalEnv() {
  try {
    const text = await readFile(path.join(repoRoot, '.env'), 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
      if (key && !(key in process.env)) process.env[key] = val;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

await loadLocalEnv();
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1';
const allowRemoteProxy = process.env.ALLOW_REMOTE_LLM_PROXY === '1';
const proxyEnabled = isLoopback || allowRemoteProxy;
try {
  await stat(path.join(root, 'data/manifest.json'));
} catch {
  console.error('Built site not found in dist/. Run `npm run build` first.');
  process.exit(1);
}
const mime = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gz': 'application/gzip', '.sha256': 'text/plain; charset=utf-8' };

async function readJsonBody(req, maxBytes = 32768) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('Request payload too large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, status, obj) {
  const buf = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-cache' });
  res.end(buf);
}

http.createServer(async (req, res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/EduGraph') { res.writeHead(302, { Location: '/EduGraph/' }); return res.end(); }
    if (pathname.startsWith('/EduGraph/')) pathname = pathname.slice('/EduGraph'.length);

    if (pathname === '/api/models' && (req.method === 'GET' || req.method === 'HEAD')) {
      const info = proxyEnabled ? getApiStatus() : { ready: false, model: null, disabledReason: 'remote_bind_disabled' };
      if (req.method === 'HEAD') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); return res.end(); }
      return sendJson(res, 200, info);
    }
    if ((pathname === '/api/student-reply' || pathname === '/api/student-analyze') && req.method === 'POST') {
      if (!proxyEnabled) {
        return sendJson(res, 403, { ok: false, error: 'Model proxy is disabled on non-loopback hosts unless ALLOW_REMOTE_LLM_PROXY=1 is set.' });
      }
      try {
        const analyze = pathname === '/api/student-analyze';
        const body = await readJsonBody(req, analyze ? 65536 : 32768);
        const result = analyze ? await analyzeStudentQuestion(body) : await generateStudentReply(body);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err?.message ?? 'Student request failed' });
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end('Method Not Allowed');
    }

    const target = path.resolve(root, `.${pathname.endsWith('/') ? pathname + 'index.html' : pathname}`);
    if (!target.startsWith(root + path.sep) && target !== root) { res.writeHead(403); return res.end(); }
    const info = await stat(target);
    if (!info.isFile()) throw new Error('Not file');
    const data = await readFile(target);
    res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'text/plain; charset=utf-8', 'Content-Length': data.length, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end();
    else res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, host, () => {
  const displayHost = host === '0.0.0.0' ? '127.0.0.1' : host;
  console.log(`Listening on    : ${host}:${port} (model proxy: ${proxyEnabled ? 'enabled' : 'disabled'})`);
  console.log(`EduGraph preview: http://${displayHost}:${port}/EduGraph/`);
  console.log(`Student Demo    : http://${displayHost}:${port}/EduGraph/student-demo.html`);
});
