import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanUrl, monitoringEnabled, reportError, scrubEvent, setMonitoringUser } from '../config/monitoring.js';

test('secrets are removed from URLs: reset and unsubscribe tokens, and shareable-profile links', () => {
  assert.equal(cleanUrl('https://app.example/reset-password?token=abc123&x=1'), 'https://app.example/reset-password?token=[removed]&x=1');
  assert.equal(cleanUrl('/api/reminders/unsubscribe?u=65a1&t=SIGNATURE'), '/api/reminders/unsubscribe?u=[removed]&t=[removed]');
  assert.equal(cleanUrl('https://app.example/s/AbCdEfGhIjKl'), 'https://app.example/s/[removed]');
  assert.equal(cleanUrl('/api/public/profile/AbCdEfGhIjKl'), '/api/public/profile/[removed]');
  assert.equal(cleanUrl('https://app.example/leaderboard'), 'https://app.example/leaderboard');
});

test('events lose cookies, headers, request bodies and personal details before they are sent', () => {
  const event = scrubEvent({
    request: { url: 'https://api.example/x?token=s3cret', cookies: { token: 'jwt' }, headers: { authorization: 'Bearer x', cookie: 'a=b' }, data: { password: 'hunter2', code: 'int main(){}' }, query_string: 'token=s3cret' },
    user: { id: 42, email: 'a@b.test', ip_address: '1.2.3.4', username: 'zen' },
    breadcrumbs: [{ data: { url: 'https://api.example/y?t=sig' }, message: 'GET /s/AbCdEfGhIjKl' }],
    exception: { values: [{ value: 'Failed for /s/AbCdEfGhIjKl' }] },
  });
  assert.deepEqual(event.request, { url: 'https://api.example/x?token=[removed]' });
  assert.deepEqual(event.user, { id: '42' });
  assert.equal(event.breadcrumbs[0].data.url, 'https://api.example/y?t=[removed]');
  assert.equal(event.breadcrumbs[0].message, 'GET /s/[removed]');
  assert.equal(event.exception.values[0].value, 'Failed for /s/[removed]');
  assert.equal(scrubEvent({ user: { email: 'only@email.test' } }).user, undefined, 'a user with no id is dropped');
});

test('without a DSN monitoring is off and every helper is a harmless no-op', () => {
  const saved = process.env.SENTRY_DSN;
  delete process.env.SENTRY_DSN;
  assert.equal(monitoringEnabled(), false);
  assert.doesNotThrow(() => { reportError(new Error('x'), { a: 1 }); setMonitoringUser('1'); });
  if (saved) process.env.SENTRY_DSN = saved;
});
