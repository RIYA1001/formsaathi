import http from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import api from './api/forms.mjs';

const files = new Map([
  ['/', ['index.html','text/html']], ['/index.html',['index.html','text/html']],
  ['/app.mjs',['app.mjs','text/javascript']], ['/language.mjs',['language.mjs','text/javascript']],
  ['/styles.css',['styles.css','text/css']]
]);
const port = Number(process.env.PORT || 3000);
http.createServer(async (req,res) => {
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    if (path === '/api/forms') {
      const controller = new AbortController();
      res.on('close',()=>controller.abort());
      const request = new Request('http://'+req.headers.host+'/api/forms',{
        method:req.method,headers:req.headers,signal:controller.signal,
        ...(req.method === 'POST' ? {body:Readable.toWeb(req),duplex:'half'} : {})
      });
      const response = await api.fetch(request);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(await response.text());
    } else if (req.method === 'GET' && files.has(path)) {
      const [file,type] = files.get(path);
      const body = await readFile(new URL(file,import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'});
      res.end(body);
    } else { res.writeHead(404); res.end('Not found'); }
  } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(port,()=>console.log('FormSaathi running on http://localhost:'+port));
