import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import forms from './api/forms.js';
import language from './api/language.js';
import { responseJson } from './language.js';

test('deployed Node entry points return JSON for status and invalid form requests', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/language') void language(req, res);
    else void forms(req, res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port;
  try {
    const status = await fetch(base + '/api/language');
    assert.equal(status.status, 200);
    assert.equal(typeof (await responseJson(status)).configured, 'boolean');
    const invalid = await fetch(base + '/api/forms', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({action: 'load', url: 'invalid'})
    });
    assert.equal(invalid.status, 400);
    assert.match((await responseJson(invalid)).error, /public Google Forms/);
    const malformed = await fetch(base + '/api/forms', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{'
    });
    assert.equal(malformed.status, 400);
    assert.equal(typeof (await responseJson(malformed)).error, 'string');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('platform text errors produce an actionable error without leaking the text', async () => {
  await assert.rejects(responseJson(new Response('A server error has occurred', {status: 500})),
    /unreadable response \(HTTP 500\)/);
});
