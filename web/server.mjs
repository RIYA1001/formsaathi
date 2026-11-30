import http from 'node:http';
import { readFile } from 'node:fs/promises';
const page = await readFile('/app/index.html');
http.createServer(async (req, res) => {
  if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page); return; }
  if (!/^\/api\/(health|ready|translate|transcribe|speech)(\?|$)/.test(req.url)) { res.writeHead(404); res.end(); return; }
  try {
    let size = 0; const chunks = [];
    for await (const chunk of req) { size += chunk.length; if (size > 8 * 1024 * 1024) throw Error(); chunks.push(chunk); }
    const upstream = await fetch('http://api:8000' + req.url.slice(4), {
      method: req.method, headers: { 'Content-Type': req.headers['content-type'] || 'application/octet-stream' },
      body: req.method === 'GET' ? undefined : Buffer.concat(chunks), signal: AbortSignal.timeout(300000)
    });
    res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store' });
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ detail: 'Local service unavailable. Start Docker and retry; manual entry is available.' })); }
}).listen(3000, '0.0.0.0');
