import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanUrl, scrubEvent } from './monitoring.js'

test('secret parts of URLs are removed', () => {
  assert.equal(cleanUrl('https://app.example/reset-password?token=abc&x=1'), 'https://app.example/reset-password?token=[removed]&x=1')
  assert.equal(cleanUrl('https://app.example/s/AbCdEfGhIjKl'), 'https://app.example/s/[removed]')
  assert.equal(cleanUrl('https://app.example/leaderboard'), 'https://app.example/leaderboard')
})

test('events carry no cookies, headers or personal details, only a user id', () => {
  const event = scrubEvent({
    request: { url: 'https://app.example/s/AbCdEfGhIjKl', headers: { cookie: 'x' }, cookies: { a: 'b' } },
    user: { id: 7, email: 'a@b.test', ip_address: '{{auto}}' },
    breadcrumbs: [{ category: 'navigation', data: { from: '/reset-password?token=zzz', to: '/s/AbCdEfGhIjKl' } }],
    exception: { values: [{ value: 'Cannot read X on /s/AbCdEfGhIjKl' }] },
  })
  assert.deepEqual(event.request, { url: 'https://app.example/s/[removed]' })
  assert.deepEqual(event.user, { id: '7' })
  assert.equal(event.breadcrumbs[0].data.from, '/reset-password?token=[removed]')
  assert.equal(event.breadcrumbs[0].data.to, '/s/[removed]')
  assert.equal(event.exception.values[0].value, 'Cannot read X on /s/[removed]')
})
