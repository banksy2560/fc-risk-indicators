/* Checks the sign-in gate and accounts without the real service.
     node --test tools/test_auth.mjs          run the checks
     node tools/test_auth.mjs --serve 8100    serve the gated site to look at (code 424242; owner@example.com / correct horse battery)
   It runs the real site/proxy.js and site/api/auth/[action].js behind a small server that follows Vercel's order (redirects, headers,
   gate, files, functions, 404). WorkOS is a stand-in written from its public API reference, so this does not prove that the live
   service answers in the same way. Every person here is made up. No packages needed. */
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const listen = (server, port = 0) => new Promise(done => server.listen(port, '127.0.0.1', () => done(server.address().port)));
const readBody = async req => { const parts = []; for await (const p of req) parts.push(p); return Buffer.concat(parts); };

/* ---------- a stand-in for WorkOS ---------- */
export const fake = { users: new Map(), events: [], pending: new Map(), resets: new Map(), down: false, lacks: '', calls: 0, n: 0 };
export function addUser(fields) {
  const id = 'user_' + String(++fake.n).padStart(4, '0');
  const user = { object: 'user', id, email_verified: false, metadata: {}, last_sign_in_at: null, created_at: new Date().toISOString(), ...fields };
  fake.users.set(id, user);
  return user;
}
export function addSignIn(user, at = new Date()) {
  user.last_sign_in_at = at.toISOString();
  fake.events.push({ object: 'event', id: 'event_' + String(++fake.n).padStart(6, '0'), event: 'session.created', created_at: at.toISOString(), data: { object: 'session', user_id: user.id } });
  fake.events.sort((a, b) => a.created_at.localeCompare(b.created_at));
}
const pub = ({ password, ...u }) => u;
const byEmail = email => [...fake.users.values()].find(u => u.email === email);
const page = (all, q) => {
  const from = q.get('after') ? all.findIndex(x => x.id === q.get('after')) + 1 : 0, limit = Number(q.get('limit') || 10), data = all.slice(from, from + limit);
  return [200, { object: 'list', data, list_metadata: { after: from + limit < all.length ? data[data.length - 1].id : null } }];
};
function service(method, url, body) {
  const p = url.pathname, q = url.searchParams, id = (p.match(/^\/user_management\/users\/(\w+)$/) || [])[1];
  if (method === 'POST' && p === '/user_management/users') {
    if (byEmail(body.email)) return [400, { code: 'user_creation_error', errors: [{ code: 'email_not_available' }] }];
    if (/^password/.test(body.password)) return [400, { code: 'password_strength_error', message: 'Password is too weak.' }];
    return [201, pub(addUser({ email: body.email, name: body.name, password: body.password }))];
  }
  if (method === 'POST' && p === '/user_management/authenticate') {
    if (body.client_id !== 'client_test' || body.client_secret !== 'test-key') return [401, { error: 'invalid_client' }];
    let user;
    if (body.grant_type === 'password') {
      user = byEmail(body.email);
      if (!user || user.password !== body.password) return [401, { code: 'invalid_credentials' }];
      if (!user.email_verified) {
        const t = 'pending/' + ++fake.n; fake.pending.set(t, user.id);
        return [403, { code: 'email_verification_required', pending_authentication_token: t, email: user.email }];
      }
    } else {
      user = fake.users.get(fake.pending.get(body.pending_authentication_token));
      if (!user || body.code !== '424242') return [400, { code: 'email_verification_code_incorrect' }];
      user.email_verified = true;
    }
    addSignIn(user);
    return [200, { user: pub(user), access_token: 'a', refresh_token: 'r' }];
  }
  if (method === 'POST' && p === '/user_management/password_reset') {
    const user = byEmail(body.email);
    if (!user) return [404, { code: 'entity_not_found' }];
    fake.resets.set('reset-' + user.id, user.id);
    return [201, { email: user.email }];
  }
  if (method === 'POST' && p === '/user_management/password_reset/confirm') {
    const user = fake.users.get(fake.resets.get(body.token));
    if (!user) return [404, { code: 'password_reset_token_not_found' }];
    fake.resets.delete(body.token); user.password = body.new_password; user.email_verified = true;
    return [200, { user: pub(user) }];
  }
  if (id && !fake.users.has(id)) return [404, { code: 'entity_not_found' }];
  if (id && method === 'GET') return [200, pub(fake.users.get(id))];
  if (id && method === 'PUT') {
    const u = fake.users.get(id);
    for (const [k, v] of Object.entries(body.metadata || {})) if (v === null) delete u.metadata[k]; else u.metadata[k] = v;
    return [200, pub(u)];
  }
  if (method === 'GET' && p === '/user_management/users') return page([...fake.users.values()].map(pub).reverse(), q);
  if (method === 'GET' && p === '/events') {
    const start = q.get('range_start'), end = q.get('range_end');
    if (start && q.get('after')) return [400, { message: 'after and range_start cannot be combined' }];
    if (start && Date.parse(end) - Date.parse(start) > 30 * 864e5) return [400, { message: 'at most 30 days' }];
    return page(fake.events.filter(e => q.getAll('events[]').includes(e.event) && (!start || e.created_at >= start) && e.created_at < end), q);
  }
  return [404, {}];
}
const workosServer = http.createServer(async (req, res) => {
  fake.calls++;
  const raw = await readBody(req);
  const [status, body] = fake.down ? [500, {}] : req.headers.authorization !== 'Bearer test-key' ? [401, {}] :
    fake.lacks ? [403, { code: 'insufficient_scope', message: 'This API key needs the ' + fake.lacks + ' scope.', required_scope: fake.lacks }] : service(req.method, new URL(req.url, 'http://x'), raw.length ? JSON.parse(raw) : {});
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
});

/* ---------- the site, in Vercel's order ---------- */
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };
const config = JSON.parse(await readFile(path.join(SITE, 'vercel.json'), 'utf8'));
let proxy, api;
const siteServer = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + req.headers.host), p = url.pathname;
  const send = async (r, extra = {}) => {
    const set = r.headers.getSetCookie();
    res.writeHead(r.status, { ...extra, ...Object.fromEntries(r.headers), ...(set.length ? { 'set-cookie': set } : {}) }).end(Buffer.from(await r.arrayBuffer()));
  };
  const moved = config.redirects.find(r => r.source === p);
  if (moved || (/\.html$/.test(p))) return res.writeHead(308, { Location: moved ? moved.destination : p.replace(/(index)?\.html$/, '') || '/' }).end();
  const headers = {};
  for (const h of config.headers) if (new RegExp('^' + h.source + '$').test(p)) for (const { key, value } of h.headers) headers[key.toLowerCase()] = value.replace('; upgrade-insecure-requests', '');
  const raw = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
  const request = () => new Request(url, { method: req.method, headers: req.headers, body: raw });
  const stopped = await proxy(request());
  if (stopped) return send(stopped, headers);
  if (p.startsWith('/api/auth/')) return send(await api.fetch(request()), headers);
  const file = path.join(SITE, path.normalize(p === '/' ? '/index.html' : decodeURIComponent(p)));
  const own = /\/(proxy\.js|package\.json|vercel\.json|README\.md)$/.test(file);
  for (const f of own ? [] : [file, file + '.html']) {
    try { const data = await readFile(f); return res.writeHead(200, { ...headers, 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }).end(data); } catch (e) {}
  }
  res.writeHead(404, { ...headers, 'Content-Type': TYPE['.html'] }).end(await readFile(path.join(SITE, '404.html')));
});

export async function start(port) {
  process.env.WORKOS_API_URL = 'http://127.0.0.1:' + await listen(workosServer);
  Object.assign(process.env, { WORKOS_API_KEY: 'test-key', WORKOS_CLIENT_ID: 'client_test', OWNER_EMAIL: 'owner@example.com' });
  proxy = (await import('../site/proxy.js')).default;
  api = (await import('../site/api/auth/[action].js')).default;
  return 'http://localhost:' + await listen(siteServer, port);
}
const PASS = 'correct horse battery';
function people() {
  const ago = d => new Date(Date.now() - d * 864e5);
  const owner = addUser({ email: 'owner@example.com', name: 'Test Owner', password: PASS, email_verified: true, created_at: ago(80).toISOString() });
  const sam = addUser({ email: 'sam@example.com', name: 'Sam Example', password: PASS, email_verified: true, created_at: ago(70).toISOString() });
  const lee = addUser({ email: 'lee.with-a-rather-long-address@department.example.com', name: 'Lee Sample', password: PASS, email_verified: true, metadata: { access: 'removed' }, created_at: ago(40).toISOString() });
  addUser({ email: 'pat@example.com', name: 'Pat Placeholder', password: PASS, created_at: ago(2).toISOString() });
  [65, 33, 12, 2.2].forEach(d => addSignIn(sam, ago(d))); [38, 35].forEach(d => addSignIn(lee, ago(d))); addSignIn(owner, ago(1));
  return { owner, sam, lee };
}

if (process.argv.includes('--serve')) {
  people();
  console.log(await start(Number(process.argv[process.argv.indexOf('--serve') + 1]) || 8100));
} else {
  const { test, after } = await import('node:test');
  const assert = (await import('node:assert/strict')).default;
  const { owner, sam, lee } = people(), base = await start();
  after(() => { siteServer.close(); workosServer.close(); siteServer.closeAllConnections(); workosServer.closeAllConnections(); });
  const get = (p, cookie, more) => fetch(base + p, { redirect: 'manual', headers: cookie ? { cookie } : {}, ...more });
  const post = (action, body, cookie, headers = {}) => fetch(base + '/api/auth/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', origin: base, ...(cookie ? { cookie } : {}), ...headers }, body: JSON.stringify(body) });
  const jar = r => r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !c.endsWith('=')).join('; ');
  const login = async (email, password = PASS) => jar(await post('login', { email, password }));
  const later = async (ms, run) => { const real = Date.now; Date.now = () => real() + ms; try { return await run(); } finally { Date.now = real; } };

  let minutes = 0;
  const soon = () => (minutes += 10) * 60000;   // past the gate's one-minute memory, and further on each time

  test('signed out: every page, data file and script is closed', async () => {
    const pages = (await readdir(SITE)).filter(f => f.endsWith('.html')).map(f => '/' + f.slice(0, -5)).filter(p => !['/login', '/signup', '/verify', '/reset'].includes(p));
    for (const p of ['/', '/index', ...pages, '/no-such-page', '/sitemap.xml', '/proxy.js', '/api', '/%62rowse', '//browse', '/login/x', '/login/']) {
      const r = await get(p);
      assert.ok([302, 401].includes(r.status), p + ' gave ' + r.status);
      assert.doesNotMatch(await r.text(), /ML-|typolog/i, p);
    }
    const walk = async d => (await Promise.all((await readdir(path.join(SITE, d), { withFileTypes: true })).map(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]))).flat();
    const files = await walk('data');
    assert.ok(files.length > 1000);
    for (let i = 0; i < files.length; i += 50) await Promise.all(files.slice(i, i + 50).map(async f => assert.equal((await get('/' + f)).status, 401, f)));
    for (const f of await walk('assets')) {
      const open = /\/(app|boot|common|auth|funnel-|icon|apple-touch-icon|og)/.test(f);
      assert.equal((await get('/' + f)).status, open ? 200 : 401, f);
    }
    for (const p of ['/data/../data/index.json', '/data/%69ndex.json', '/assets/app.00000000.css/../../data/index.json', '/data/index.json?x=/login']) assert.equal((await get(p)).status, 401, p);
  });

  test('the sign-in pages are open and need nothing that is closed', async () => {
    for (const p of ['/login', '/signup', '/verify', '/reset']) {
      const r = await get(p), html = await r.text();
      assert.equal(r.status, 200);
      assert.doesNotMatch(html, /ML-MULE/);
      for (const [, f] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) assert.equal((await get(f)).status, 200, p + ' ' + f);
    }
  });

  test('the page first asked for is remembered', async () => {
    assert.equal((await get('/browse?shared=1')).headers.get('location'), '/login?next=%2Fbrowse%3Fshared%3D1');
    assert.equal((await get('/')).headers.get('location'), '/login');
  });

  test('sign in opens the site; the cookie is out of reach of scripts', async () => {
    const r = await post('login', { email: ' Sam@Example.com ', password: PASS });
    assert.equal(r.status, 200);
    assert.match(r.headers.getSetCookie()[0], /^__Host-fc_session=.*Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Lax$/);
    const c = jar(r);
    for (const p of ['/', '/browse', '/data/index.json', '/account']) assert.equal((await get(p, c)).status, 200, p);
    assert.equal((await get('/no-such-page', c)).status, 404);
    assert.match((await get('/data/index.json', c)).headers.get('cache-control'), /private/);
  });

  test('a wrong password and an unknown address get the same answer', async () => {
    const a = await post('login', { email: 'sam@example.com', password: 'nope nope nope' }), b = await post('login', { email: 'nobody@example.com', password: 'nope nope nope' });
    assert.equal(a.status, 401); assert.equal(b.status, 401);
    assert.equal(await a.text(), await b.text());
    assert.equal(a.headers.getSetCookie().length, 0);
  });

  test('a changed, made-up or old cookie does not open the site', async () => {
    const c = await login('sam@example.com'), [name, value] = [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)], [body, mac] = value.split('.');
    const forged = Buffer.from(JSON.stringify({ u: owner.id, t: Date.now() })).toString('base64url');
    for (const v of [forged + '.' + mac, body + '.', body, body + '.' + mac.slice(0, -1) + (mac.endsWith('A') ? 'B' : 'A'), value + '.x', 'x.y', '']) assert.equal((await get('/data/index.json', name + '=' + v)).status, 401, v);
    assert.equal(await later(6.9 * 864e5, async () => (await get('/data/index.json', c)).status), 200);
    assert.equal(await later(7.1 * 864e5, async () => (await get('/data/index.json', c)).status), 401);
  });

  test('sign up: the email has to be confirmed first', async () => {
    const r = await post('signup', { name: 'New Person', email: 'new@example.com', password: 'four unrelated words' });
    assert.deepEqual(await r.json(), { next: 'verify' });
    const pending = jar(r);
    assert.match(pending, /^__Host-fc_pending=/);
    assert.equal((await get('/data/index.json', pending)).status, 401);
    assert.equal((await post('verify', { code: '000000' }, pending)).status, 400);
    const done = await post('verify', { code: '424 242' }, pending);
    assert.equal(done.status, 200);
    assert.equal((await get('/data/index.json', jar(done))).status, 200);
    assert.equal((await post('verify', { code: '424242' })).status, 400);
  });

  test('sign up: bad details are named', async () => {
    const field = async b => (await (await post('signup', { name: 'A', email: 'a@example.com', password: 'four unrelated words', ...b })).json()).field;
    assert.equal(await field({ name: ' ' }), 'name');
    assert.equal(await field({ email: 'nope' }), 'email');
    assert.equal(await field({ password: 'short' }), 'password');
    assert.equal(await field({ password: 'password123' }), 'password');
    assert.equal(await field({ email: 'sam@example.com' }), 'email');
  });

  test('sign out clears the cookie', async () => {
    const r = await post('logout', {}, await login('sam@example.com'));
    assert.match(r.headers.getSetCookie()[0], /^__Host-fc_session=; Path=\/; Max-Age=0/);
  });

  test('password reset: same answer for everyone, link works once, other devices are signed out', async () => {
    const old = await login('sam@example.com');
    const known = await post('reset-request', { email: 'sam@example.com' }), unknown = await post('reset-request', { email: 'nobody@example.com' });
    assert.equal(await known.text(), await unknown.text()); assert.equal(known.status, unknown.status);
    const token = 'reset-' + sam.id;
    assert.equal((await post('reset', { token, password: 'short' })).status, 400);
    assert.equal((await post('reset', { token, password: 'a new long password' })).status, 200);
    assert.equal((await post('reset', { token, password: 'a new long password' })).status, 400);
    assert.equal(await later(soon(), async () => (await get('/data/index.json', old)).status), 401);
    assert.equal((await post('login', { email: 'sam@example.com', password: PASS })).status, 401);
    sam.password = PASS;
  });

  test('only the owner sees people and can remove access', async () => {
    const s = await login('sam@example.com'), o = await login('owner@example.com');
    assert.equal((await get('/api/auth/people')).status, 401);
    assert.equal((await get('/api/auth/people', s)).status, 403);
    assert.equal((await post('access', { id: owner.id, allow: false }, s)).status, 403);
    assert.equal((await post('access', { id: sam.id, allow: false })).status, 401);
    const list = await (await get('/api/auth/people', o)).json(), row = list.people.find(p => p.id === sam.id);
    assert.ok(row.times.length >= 4); assert.ok(row.times[0] > row.times[1]);
    assert.ok(!JSON.stringify(list).includes(PASS));
    assert.equal((await post('access', { id: owner.id, allow: false }, o)).status, 400);

    assert.equal((await post('access', { id: sam.id, allow: false }, o)).status, 200);
    assert.equal(await later(soon(), async () => (await get('/data/index.json', s)).status), 401);
    const back = await post('login', { email: 'sam@example.com', password: PASS });
    assert.equal(back.status, 403); assert.equal(back.headers.getSetCookie().length, 0);
    assert.equal((await post('access', { id: sam.id, allow: true }, o)).status, 200);
    const again = await login('sam@example.com');
    assert.equal(await later(soon(), async () => (await get('/data/index.json', again)).status), 200);
  });

  test('an unconfirmed address that matches the owner’s is not the owner', async () => {
    owner.email_verified = false;
    const c = await login('sam@example.com');
    sam.email = 'owner@example.com'; sam.email_verified = false;
    assert.equal((await get('/api/auth/people', c)).status, 401);
    sam.email = 'sam@example.com'; sam.email_verified = owner.email_verified = true;
  });

  test('a removed account cannot come back in through a code or a reset', async () => {
    fake.pending.set('p-lee', lee.id);
    assert.equal((await post('verify', { code: '424242' }, '__Host-fc_pending=p-lee')).status, 403);
    fake.resets.set('r-lee', lee.id);
    await post('reset', { token: 'r-lee', password: 'another long password' });
    assert.equal((await post('login', { email: lee.email, password: 'another long password' })).status, 403);
  });

  test('another site cannot act for a visitor', async () => {
    const o = await login('owner@example.com');
    for (const origin of ['https://evil.example', 'null', '']) assert.equal((await post('access', { id: sam.id, allow: false }, o, { origin })).status, 403, origin);
    assert.equal((await fetch(base + '/api/auth/logout', { method: 'POST', headers: { origin: base, cookie: o, 'Content-Type': 'text/plain' }, body: '{}' })).status, 415);
    assert.equal((await get('/api/auth/login', o)).status, 404);
    assert.equal((await get('/api/auth/constructor', o)).status, 404);
  });

  test('if the service is down the site stays closed and says so', async () => {
    const c = await login('sam@example.com');
    fake.down = true;
    try {
      assert.equal(await later(soon(), async () => (await get('/data/index.json', c)).status), 503);
      const r = await post('login', { email: 'sam@example.com', password: PASS });
      assert.equal(r.status, 503); assert.match(await r.text(), /not available/);
    } finally { fake.down = false; }
    assert.equal(await later(soon(), async () => (await get('/data/index.json', c)).status), 200);
  });

  test('if the service refuses our key it is an outage, not a wrong password', async () => {
    process.env.WORKOS_API_KEY = 'old-key';
    try {
      const people = [['login', { email: 'sam@example.com', password: PASS }], ['reset-request', { email: 'sam@example.com' }],
        ['signup', { name: 'New', email: 'new-key@example.com', password: PASS }]];
      for (const [action, body] of people) assert.equal((await post(action, body)).status, 503, action);
    } finally { process.env.WORKOS_API_KEY = 'test-key'; }
  });

  test('if the key lacks a permission it is an outage, and the log names the permission', async t => {
    const lines = []; t.mock.method(console, 'error', (...a) => lines.push(a.join(' ')));
    const secret = 'a-password-to-look-for';
    for (const [lacks, action, body] of [['authn:write', 'login', { email: 'sam@example.com', password: secret }],
      ['user_creds:write', 'signup', { name: 'New', email: 'new-scope@example.com', password: secret }],
      ['user_creds:write', 'reset-request', { email: 'sam@example.com' }], ['authn:write', 'reset', { token: 'reset-x', password: secret }]]) {
      fake.lacks = lacks;
      try { assert.equal((await post(action, body)).status, 503, action); } finally { fake.lacks = ''; }
      assert.match(lines.pop(), new RegExp('insufficient_scope ' + lacks));
    }
    assert.doesNotMatch(lines.join(), /@example|a-password|test-key/);
  });

  test('a page load asks the service once, not once a file', async () => {
    const c = await login('sam@example.com');
    await later(soon(), async () => {
      const before = fake.calls;
      await Promise.all(Array.from({ length: 30 }, () => get('/data/index.json', c)));
      assert.equal(fake.calls - before, 1);
    });
  });
}
