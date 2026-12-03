import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { accountLoginLimiter } from '../middleware/rateLimits.js';

test('login limit blocks guessing one account without blocking classmates on the same network', async (t) => {
  const app = express();
  app.use(express.json());
  app.post('/login', accountLoginLimiter, (_req, res) => res.status(401).json({ message: 'Invalid email or password' }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/login`;
  const attempt = (email) => fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrong' }),
  }).then((r) => r.status);

  for (let i = 0; i < 10; i += 1) assert.equal(await attempt('asha@example.com'), 401);
  assert.equal(await attempt('asha@example.com'), 429);
  assert.equal(await attempt(' ASHA@example.com '), 429, 'the same account in other casing is still the same account');
  assert.equal(await attempt('ravi@example.com'), 401, 'another student on the same network can still sign in');
});
