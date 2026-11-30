/**
 * A quick self-check of the running product. It opens pages and calls the API the way a student would, and prints
 * a pass or fail line for each, so you find a broken feature before a student does.
 *
 *   npm run smoke                                   checks http://localhost:5001 (and the site on :5173)
 *   API_URL=https://your-api SITE_URL=https://your-site npm run smoke     checks the live product
 *   npm run smoke -- --read-only                    does not sign in, so it creates no account at all
 *
 * Without --read-only it starts one demo session (the "Try the demo" button): a temporary account that expires by
 * itself, and that never shows on the leaderboard or in analytics. It also needs the code runner to be up.
 */
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '');
const isLocal = /localhost|127\.0\.0\.1/.test(API);
const SITE = (process.env.SITE_URL || (isLocal ? 'http://localhost:5173' : '')).replace(/\/$/, '');
const READ_ONLY = process.argv.includes('--read-only');
const SLOW_MS = 3000;

const results = [];
let cookie = '';

async function call(method, path, { body, base = API, auth = true, timeoutMs = 90000 } = {}) {
  const started = Date.now();
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(auth && cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const why = err.cause?.code === 'ECONNREFUSED' ? 'nothing is listening there. Is the server running?' : err.name === 'TimeoutError' ? `no answer after ${Math.round(timeoutMs / 1000)} s` : (err.cause?.code || err.message);
    throw new Error(`Could not reach ${base}${path}: ${why}`);
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON: pages are HTML */ }
  return { res, status: res.status, text, json, ms: Date.now() - started };
}

async function check(name, fn) {
  const started = Date.now();
  try {
    const note = await fn();
    const ms = Date.now() - started;
    results.push({ name, ok: true, ms, note, slow: ms > SLOW_MS });
    console.log(`  ✓ ${name}${note ? ` (${note})` : ''}  ${ms} ms${ms > SLOW_MS ? '  ← slow' : ''}`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, note: err.message });
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
}
function expect(condition, message) { if (!condition) throw new Error(message); }
const section = (title) => console.log(`\n${title}`);

console.log(`Checking the API at ${API}${SITE ? ` and the site at ${SITE}` : ''}${READ_ONLY ? ' (read-only)' : ''}`);

section('The server');
await check('API is up', async () => {
  const r = await call('GET', '/api/health');
  expect(r.status === 200 && r.json?.status === 'ok', `GET /api/health answered ${r.status}`);
});
await check('Unknown routes answer 404, not a crash', async () => {
  const r = await call('GET', '/api/does-not-exist');
  expect(r.status === 404, `answered ${r.status}`);
});
await check('Security headers are on', async () => {
  const r = await call('GET', '/api/health');
  expect(r.res.headers.get('x-content-type-options') === 'nosniff', 'x-content-type-options header is missing');
});

section('Private things stay private');
for (const path of ['/api/admin/stats', '/api/tasks', '/api/leaderboard', '/api/chat', '/api/auth/me']) {
  await check(`${path} needs a sign-in`, async () => {
    const r = await call('GET', path, { auth: false });
    expect(r.status === 401, `answered ${r.status} without signing in (expected 401)`);
  });
}
await check('The reminder job refuses to run without its secret', async () => {
  const r = await call('GET', '/api/reminders/run', { auth: false });
  expect([401, 503].includes(r.status), `answered ${r.status} (expected 401 or 503)`);
});
await check('A shared-profile link that does not exist is a 404', async () => {
  const r = await call('GET', '/api/public/profile/doesnotexist123', { auth: false });
  expect(r.status === 404, `answered ${r.status}`);
});

if (SITE) {
  section('The website');
  for (const path of ['/', '/login', '/signup', '/forgot-password', '/s/doesnotexist123']) {
    await check(`${path} loads`, async () => {
      const r = await call('GET', path, { base: SITE, auth: false });
      expect(r.status === 200 && /<div id="root"/.test(r.text), `answered ${r.status}${r.status === 200 ? ' but the page shell is missing' : ''}`);
    });
  }
  for (const path of ['/brand-mark.svg', '/favicon.svg', '/site.webmanifest']) {
    await check(`${path} loads`, async () => {
      const r = await call('GET', path, { base: SITE, auth: false });
      expect(r.status === 200, `answered ${r.status}`);
    });
  }
}

if (!READ_ONLY) {
  section('Signing in (demo session)');
  await check('Start a demo session', async () => {
    const r = await call('POST', '/api/auth/demo', { auth: false });
    expect(r.status === 200 || r.status === 201, `answered ${r.status}: ${r.json?.message ?? r.text.slice(0, 80)}`);
    cookie = (r.res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
    expect(cookie, 'no sign-in cookie was set');
  });

  if (cookie) {
    await check('The session is recognised', async () => {
      const r = await call('GET', '/api/auth/me');
      expect(r.status === 200 && r.json?.user?.isDemo, `answered ${r.status}`);
    });

    section('Learning content');
    for (const language of ['c', 'javascript', 'python']) {
      await check(`${language} questions list`, async () => {
        const r = await call('GET', `/api/tasks?language=${language}`);
        expect(r.status === 200, `answered ${r.status}`);
        const tasks = r.json?.tasks ?? r.json?.categories ?? r.json;
        expect(tasks && (Array.isArray(tasks) ? tasks.length : Object.keys(tasks).length), 'the list came back empty');
      });
    }
    let first = null;
    await check('The first C question opens', async () => {
      const r = await call('GET', '/api/tasks/hello-world');
      expect(r.status === 200 && r.json?.task?.slug === 'hello-world', `answered ${r.status}`);
      first = r.json.task;
      expect(first.starterCode && first.description, 'the question is missing its text or starter code');
    });
    await check('The Python guide loads', async () => {
      const r = await call('GET', '/api/guides/python');
      expect(r.status === 200 && r.json?.lessons?.length > 0, `answered ${r.status}`);
    });
    await check('Dashboard numbers load', async () => {
      const r = await call('GET', '/api/tasks/overview');
      expect(r.status === 200, `answered ${r.status}`);
    });

    section('Running code (needs the code runner)');
    await check('A C program runs and prints', async () => {
      const r = await call('POST', '/api/execute', { language: 'c', code: '#include <stdio.h>\nint main(void){printf("smoke ok\\n");return 0;}' });
      expect(r.status === 200 && r.json?.status === 'Success' && /smoke ok/.test(r.json.stdout), `answered ${r.status} ${r.json?.status ?? ''} ${r.json?.message ?? ''}`);
    });
    await check('A C compile error is reported, not a crash', async () => {
      const r = await call('POST', '/api/execute', { language: 'c', code: '#include <stdio.h>\nint main(void){printf("x")\nreturn 0;}' });
      expect(r.status === 200 && r.json?.status === 'Compilation Error' && r.json.compileOutput, `answered ${r.status} ${r.json?.status ?? ''}`);
    });
    await check('A JavaScript program runs', async () => {
      const r = await call('POST', '/api/execute', { language: 'javascript', code: 'console.log("smoke ok")' });
      expect(r.status === 200 && r.json?.status === 'Success' && /smoke ok/.test(r.json.stdout), `answered ${r.status} ${r.json?.status ?? ''} ${r.json?.message ?? ''}`);
    });
    await check('A Python program runs', async () => {
      const r = await call('POST', '/api/execute', { language: 'python', code: 'print("smoke ok")' });
      expect(r.status === 200 && r.json?.status === 'Success' && /smoke ok/.test(r.json.stdout), `answered ${r.status} ${r.json?.status ?? ''} ${r.json?.message ?? ''}`);
    });
    await check('A correct answer is accepted, a wrong one is not', async () => {
      const good = await call('POST', '/api/submissions', { taskSlug: 'hello-world', code: '#include <stdio.h>\nint main(void){printf("Hello, World!\\n");return 0;}' });
      expect(good.status === 200 || good.status === 201, `submitting answered ${good.status} ${good.json?.message ?? ''}`);
      expect((good.json?.submission ?? good.json)?.status === 'Accepted', `correct answer got "${(good.json?.submission ?? good.json)?.status}"`);
      const bad = await call('POST', '/api/submissions', { taskSlug: 'hello-world', code: '#include <stdio.h>\nint main(void){printf("nope\\n");return 0;}' });
      expect((bad.json?.submission ?? bad.json)?.status === 'Wrong Answer', `wrong answer got "${(bad.json?.submission ?? bad.json)?.status}"`);
    });

    section('Community');
    await check('Leaderboard loads', async () => {
      const r = await call('GET', '/api/leaderboard?podium=true');
      expect(r.status === 200 && Array.isArray(r.json?.entries), `answered ${r.status}`);
    });
    await check('Weekly leaderboard loads', async () => {
      const r = await call('GET', '/api/leaderboard?period=week');
      expect(r.status === 200, `answered ${r.status}`);
    });
    await check('Chat loads', async () => {
      const r = await call('GET', '/api/chat');
      expect(r.status === 200 && Array.isArray(r.json?.messages), `answered ${r.status}`);
    });
    await check('Who is online loads', async () => {
      const r = await call('GET', '/api/chat/presence');
      expect(r.status === 200, `answered ${r.status}`);
    });
    await check('A demo account cannot post in chat', async () => {
      const r = await call('POST', '/api/chat', { text: 'smoke test', channel: 'discussion' });
      expect(r.status === 403, `answered ${r.status} (expected 403)`);
    });
    await check('A demo account cannot open admin pages', async () => {
      const r = await call('GET', '/api/admin/stats');
      expect([401, 403].includes(r.status), `answered ${r.status}`);
    });
  }
}

const failed = results.filter((r) => !r.ok);
const slow = results.filter((r) => r.slow);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed${slow.length ? `, ${slow.length} slow` : ''}.`);
if (failed.length) {
  console.log('\nNeeds attention:');
  for (const f of failed) console.log(`  - ${f.name}: ${f.note}`);
}
process.exit(failed.length ? 1 : 0);
