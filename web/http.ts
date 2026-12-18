import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';

type NodeRequest = IncomingMessage & {body?: unknown};

// Vercel can preparse JSON before invoking a Node handler. Local HTTP requests
// instead arrive as streams. Both go through the same bounded Web API handlers.
export function nodeHandler(handle: (request: Request) => Promise<Response>) {
  return async (incoming: NodeRequest, outgoing: ServerResponse) => {
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(incoming.headers)) {
        if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      }
      const protocol = headers.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
      const url = new URL(incoming.url ?? '/', protocol + '://' + (headers.get('host') ?? 'localhost'));
      const controller = new AbortController();
      outgoing.on('close', () => controller.abort());
      const init: RequestInit & {duplex?: 'half'} = {
        method: incoming.method, headers, signal: controller.signal
      };
      if (!['GET', 'HEAD'].includes(incoming.method ?? 'GET')) {
        if (incoming.body !== undefined) {
          init.body = Buffer.isBuffer(incoming.body) ? new Uint8Array(incoming.body)
            : typeof incoming.body === 'string' ? incoming.body : JSON.stringify(incoming.body);
        } else {
          init.body = Readable.toWeb(incoming) as unknown as ReadableStream<Uint8Array>;
          init.duplex = 'half';
        }
      }
      const response = await handle(new Request(url, init));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store'
      });
      outgoing.end(JSON.stringify({error: 'The service could not complete this request. Please retry.'}));
    }
  };
}
