import http from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import * as api from './api/forms.ts';
import * as speech from './api/speech.ts';
import * as language from './api/language.ts';

const routes=new Map([['/api/forms',api],['/api/speech',speech],['/api/language',language]]);

const files = new Map([
  ['/', ['index.html','text/html']], ['/index.html',['index.html','text/html']],
  ['/app.mjs',['app.mjs','text/javascript']], ['/language.js',['language.js','text/javascript']],
  ['/styles.css',['styles.css','text/css']], ['/i18n.js',['i18n.js','text/javascript']]
]);
const port = Number(process.env.PORT || 3000);
http.createServer(async (req,res) => {
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    if (routes.has(path)) {
      const controller = new AbortController();
      res.on('close',()=>controller.abort());
      const request = new Request(new URL(req.url,'http://'+req.headers.host),{
        method:req.method,headers:Object.fromEntries(Object.entries(req.headers).filter(([,value])=>value!==undefined).map(([key,value])=>[key,Array.isArray(value)?value.join(', '):value])),signal:controller.signal,
        ...(req.method === 'POST' ? {body:Readable.toWeb(req) as unknown as ReadableStream<Uint8Array>,duplex:'half'} : {})
      });
      const response = await routes.get(path).handleRequest(request);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } else if (req.method === 'GET' && files.has(path)) {
      const [file,type] = files.get(path);
      const body = await readFile(new URL(file,import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'});
      res.end(body);
    } else { res.writeHead(404); res.end('Not found'); }
  } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(port,()=>console.log('FormSaathi running on http://localhost:'+port));
