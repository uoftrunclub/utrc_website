/* node --test upload-worker/test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from './worker.mjs';
import { fakeDrive, ROOT } from './fake-drive.mjs';

const ORIGIN = 'https://uoftrunclub.ca';

async function setup() {
  const d = fakeDrive();
  let tries = 0;
  const env = { UPLOAD_PASSWORD: 'correct horse battery', GOOGLE_REFRESH_TOKEN: 'r', ROOT_FOLDER_ID: ROOT,
    ALLOWED_ORIGINS: ORIGIN, LOGIN_LIMIT: { limit: async () => ({ success: ++tries <= 5 }) } };
  const req = async (method, path, body, token, origin = ORIGIN) => {
    const r = await handle(new Request('https://w' + path, { method, body: body && JSON.stringify(body),
      headers: { origin, ...(token ? { authorization: 'Bearer ' + token } : {}) } }), env, d.fetcher);
    return { status: r.status, body: await r.json().catch(() => null), headers: r.headers };
  };
  const { token } = (await req('POST', '/login', { password: env.UPLOAD_PASSWORD })).body;
  const run = d.folder('2026-12-21-monday', ROOT);
  const hl = d.folder('highlights', run);
  const [a, b, c] = ['a.jpg', 'b.jpg', 'c.jpg'].map(n => d.add(n, run, { size: '5' }));
  const inside = id => [...d.files.values()].filter(f => f.parents.includes(id) && !f.trashed);
  return { d, env, req, token, run, hl, a, b, c, inside, call: (m, p, x) => req(m, p, x, token) };
}

test('password: wrong, missing, forged, changed, rate-limited, other sites', async () => {
  const s = await setup();
  assert.equal((await s.req('POST', '/login', { password: 'nope' })).status, 401);
  assert.equal((await s.req('GET', '/runs')).status, 401);
  assert.equal((await s.req('GET', '/runs', null, `${Date.now() + 1e9}.${'0'.repeat(64)}`)).status, 401);
  assert.equal((await s.call('GET', '/runs')).status, 200);
  assert.equal((await s.req('GET', '/runs', null, s.token, 'https://evil.example')).status, 403);
  s.env.UPLOAD_PASSWORD = 'something else now';
  assert.equal((await s.call('GET', '/runs')).status, 401);
  for (let i = 0; i < 4; i++) await s.req('POST', '/login', { password: 'nope' });
  assert.equal((await s.req('POST', '/login', { password: 'something else now' })).status, 429);
});

test('runs: lists dated folders only, creates well-named ones, never twice', async () => {
  const s = await setup();
  s.d.folder('not a run', ROOT); s.d.folder('2026-02-31-fake-date', ROOT);
  assert.deepEqual((await s.call('GET', '/runs')).body.runs.map(r => r.name), ['2026-12-21-monday']);
  const one = await s.call('POST', '/runs', { date: '2026-12-22', name: " Santa's Café/Run! " });
  assert.equal(one.body.run.name, '2026-12-22-Santas-Cafe-Run');
  assert.equal((await s.call('POST', '/runs', { date: '2026-12-22', name: 'santas cafe run' })).body.run.id, one.body.run.id);
  assert.equal((await s.call('POST', '/runs', { date: '2026-12-23' })).body.run.name, '2026-12-23-wednesday');
  assert.equal((await s.call('POST', '/runs', { date: '2026-02-31' })).status, 400);
});

test('upload: goes to the chosen run, refuses other folders and file types', async () => {
  const s = await setup();
  const up = await s.call('POST', `/runs/${s.run}/upload`, { name: 'x.jpg', type: 'image/jpeg', size: 3 });
  const sess = s.d.sessions.get(up.body.uploadUrl.split('/').pop());
  assert.deepEqual(sess.parents, [s.run]);
  assert.equal(sess.origin, ORIGIN);
  const outside = s.d.folder('2026-01-01-private', 'elsewhere');
  assert.equal((await s.call('POST', `/runs/${outside}/upload`, { name: 'x.jpg', type: 'image/jpeg', size: 3 })).status, 404);
  assert.equal((await s.call('POST', `/runs/${s.run}/upload`, { name: 'x.html', type: 'text/html', size: 3 })).status, 415);
  assert.equal((await s.call('POST', `/runs/${s.run}/upload`, { name: 'x.svg', type: 'image/svg+xml', size: 3 })).status, 415);
});

test('highlights: ordered shortcuts, reordered, removed, originals untouched', async () => {
  const s = await setup();
  const names = () => s.inside(s.hl).map(f => f.name).sort();
  const set = ids => s.call('PUT', `/runs/${s.run}/highlights`, { ids });
  assert.equal((await set([s.c, s.a])).status, 200);
  assert.deepEqual(names(), ['01 c.jpg', '02 a.jpg']);
  await set([s.a, s.c]);
  assert.deepEqual(names(), ['01 a.jpg', '02 c.jpg']);
  const items = (await s.call('GET', `/runs/${s.run}/media`)).body.items;
  assert.deepEqual(items.map(i => [i.name, i.highlight]), [['a.jpg', 1], ['b.jpg', 0], ['c.jpg', 2]]);
  await set([]);
  assert.deepEqual(names(), []);
  assert.ok([s.a, s.b, s.c].every(id => !s.d.files.get(id).trashed));
  assert.equal((await set(['someone_elses_file'])).status, 409);
});

test('highlights: hand-moved photos and outside shortcuts stay in the run', async () => {
  const s = await setup();
  const moved = s.d.add('hand.jpg', s.hl);
  const far = s.d.add('far.jpg', 'elsewhere');
  s.d.add('far.jpg', s.hl, { mimeType: 'application/vnd.google-apps.shortcut', shortcutDetails: { targetId: far } });
  await s.call('PUT', `/runs/${s.run}/highlights`, { ids: [s.b] });
  assert.deepEqual(s.inside(s.hl).map(f => f.name), ['01 b.jpg']);
  const items = (await s.call('GET', `/runs/${s.run}/media`)).body.items.map(i => i.id);
  assert.ok(items.includes(moved) && items.includes(far));
});

test('linking a folder', async () => {
  const s = await setup();
  const link = id => s.call('POST', `/runs/${s.run}/link`, { url: `https://drive.google.com/drive/u/1/folders/${id}?usp=sharing` });
  const big = s.d.folder('Big one', 'x', { permissions: [{ type: 'anyone' }] });
  assert.match((await link(big)).body.error, /No photos/);
  const p = s.d.add('p.jpg', big);
  assert.deepEqual((await link(big)).body, { name: 'Big one', count: 1 });
  assert.equal((await link(big)).status, 409);
  assert.ok((await s.call('GET', `/runs/${s.run}/media`)).body.items.some(i => i.id === p));
  assert.match((await link(s.d.folder('Mine', 'x', { permissions: [{ type: 'user' }] }))).body.error, /private/);
  assert.match((await link(s.d.folder('Hidden', 'x', { private: true }))).body.error, /can’t open/);
  assert.equal((await link(ROOT)).status, 400);
  assert.equal((await s.call('POST', `/runs/${s.run}/link`, { url: 'https://evil.example/folders/abcdefghijkl' })).status, 400);
});

test('thumbnails need a valid signature', async () => {
  const s = await setup();
  const t = (await s.call('GET', `/runs/${s.run}/media`)).body.items[0].thumb;
  assert.equal((await s.req('GET', t)).status, 200);
  assert.equal((await s.req('GET', t.replace(s.a, s.b))).status, 403);
});
