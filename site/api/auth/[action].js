/* Sign-up, sign-in, email code, password reset, sign-out, and the owner's list of people. One small JSON endpoint per action. */
import {
  PENDING, SESSION, SESSION_DAYS, ServiceError, authenticate, cookie, cookies, currentUser, isOwner, isRemoved, makeSession, setMetadata, workos,
} from '../_auth.js';

const json = (status, body, set = []) => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  set.forEach(c => headers.append('Set-Cookie', c));
  return new Response(JSON.stringify(body), { status, headers });
};
const fail = (status, message, field) => json(status, { error: message, field });
const text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : '';
const email = v => { const e = text(v, 254).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };
const password = v => typeof v === 'string' && v.length >= 10 && v.length <= 256 ? v : '';
const visitor = request => {
  const ip = (request.headers.get('x-real-ip') || '').trim(), agent = (request.headers.get('user-agent') || '').slice(0, 500);
  return { ...(ip ? { ip_address: ip } : {}), ...(agent ? { user_agent: agent } : {}) };
};
const drop = name => cookie(name, '', 0);

const SHORT = 'Use at least 10 characters.';
const WRONG = 'That email and password don’t match an account.';
const REMOVED = 'This account no longer has access to the site.';
const BUSY = 'Too many tries. Wait a minute, then try again.';

/* Every way of signing in ends here. */
function signedIn(user) {
  if (isRemoved(user)) return fail(403, REMOVED);
  return json(200, { next: 'site' }, [cookie(SESSION, makeSession(user.id), SESSION_DAYS * 86400), drop(PENDING)]);
}

async function signIn(request, fields) {
  try { return signedIn((await authenticate({ grant_type: 'password', ...fields, ...visitor(request) })).user); }
  catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    if (e.body.code === 'email_verification_required' && e.body.pending_authentication_token)
      return json(200, { next: 'verify' }, [cookie(PENDING, encodeURIComponent(e.body.pending_authentication_token), 900)]);
    if (e.status === 429) return fail(429, BUSY);
    if (e.status >= 500) throw e;
    if (e.body.pending_authentication_token || e.body.error === 'sso_required') {
      console.error('sign-in needs an unsupported step:', e.body.code || e.body.error);
      return fail(403, 'This account needs a sign-in step that this site doesn’t have yet.');
    }
    return fail(401, WRONG, 'password');
  }
}

const POST = {
  async login(request, body) {
    const fields = { email: email(body.email), password: typeof body.password === 'string' ? body.password.slice(0, 256) : '' };
    if (!fields.email) return fail(400, 'Enter your email address.', 'email');
    if (!fields.password) return fail(400, 'Enter your password.', 'password');
    return signIn(request, fields);
  },

  async signup(request, body) {
    const name = text(body.name, 100), fields = { email: email(body.email), password: password(body.password) };
    if (!name) return fail(400, 'Enter your name.', 'name');
    if (!fields.email) return fail(400, 'Enter an email address, such as name@example.com.', 'email');
    if (!fields.password) return fail(400, SHORT, 'password');
    try { await workos('POST', '/user_management/users', { ...fields, name, ...visitor(request) }); }
    catch (e) {
      if (!(e instanceof ServiceError) || e.status >= 500) throw e;
      if (e.status === 429) return fail(429, BUSY);
      const why = JSON.stringify(e.body);
      if (/password/i.test(why) && !/email/i.test(why)) return fail(400, 'Choose a longer password that you don’t use anywhere else, such as four unrelated words.', 'password');
      return fail(400, 'We couldn’t create an account with that email. If you already have one, sign in or reset your password.', 'email');
    }
    return signIn(request, fields);
  },

  async verify(request, body) {
    const code = String(body.code || '').replace(/\s/g, ''), pending = decodeURIComponent(cookies(request)[PENDING] || '');
    if (!pending) return fail(400, 'That code has run out. Sign in again to get a new one.');
    if (!/^\d{6}$/.test(code)) return fail(400, 'Enter the 6 digits from the email.', 'code');
    try {
      return signedIn((await authenticate({ grant_type: 'urn:workos:oauth:grant-type:email-verification:code',
        code, pending_authentication_token: pending, ...visitor(request) })).user);
    } catch (e) {
      if (!(e instanceof ServiceError) || e.status >= 500) throw e;
      return e.status === 429 ? fail(429, BUSY) : fail(400, 'That code didn’t work. Check it, or sign in again to get a new one.', 'code');
    }
  },

  /* The answer is the same whether or not the address has an account, so this can't be used to find out who does. */
  async 'reset-request'(request, body) {
    const to = email(body.email);
    if (!to) return fail(400, 'Enter your email address.', 'email');
    try { await workos('POST', '/user_management/password_reset', { email: to }); }
    catch (e) { if (!(e instanceof ServiceError) || e.status >= 500) throw e; }
    return json(200, { next: 'sent' });
  },

  async reset(request, body) {
    const token = text(body.token, 500), next = password(body.password);
    if (!token) return fail(400, 'This link is incomplete. Ask for a new one.');
    if (!next) return fail(400, SHORT, 'password');
    let user;
    try { user = await workos('POST', '/user_management/password_reset/confirm', { token, new_password: next }); }
    catch (e) {
      if (!(e instanceof ServiceError) || e.status >= 500) throw e;
      if (/password_(strength|too)|weak|breach/i.test(JSON.stringify(e.body))) return fail(400, 'Choose a longer password that you don’t use anywhere else, such as four unrelated words.', 'password');
      return fail(400, 'This link has run out or was already used. Ask for a new one.');
    }
    await setMetadata((user.user || user).id, { valid_from: String(Date.now()) });   // signs out every device
    return json(200, { next: 'login' }, [drop(SESSION)]);
  },

  async logout() { return json(200, { next: 'login' }, [drop(SESSION), drop(PENDING)]); },

  /* owner only: remove or give back one person's access */
  async access(request, body) {
    const me = await currentUser(request);
    if (!me) return fail(401, 'signed_out');
    if (!isOwner(me)) return fail(403, 'Only the site’s owner can do that.');
    const id = text(body.id, 100);
    if (!/^user_\w+$/.test(id) || typeof body.allow !== 'boolean') return fail(400, 'That request was incomplete.');
    if (id === me.id) return fail(400, 'You can’t remove your own access.');
    await setMetadata(id, body.allow ? { access: null } : { access: 'removed', valid_from: String(Date.now()) });
    return json(200, { ok: true });
  },
};

const GET = {
  async me(request) {
    const me = await currentUser(request);
    return me ? json(200, { name: me.name || [me.first_name, me.last_name].filter(Boolean).join(' '), email: me.email, owner: isOwner(me) }) : fail(401, 'signed_out');
  },

  /* owner only: everyone with an account and when they signed in over the last 90 days, which is as far back as the service keeps it */
  async people(request) {
    const me = await currentUser(request);
    if (!me) return fail(401, 'signed_out');
    if (!isOwner(me)) return fail(403, 'Only the site’s owner can see this.');
    const [users, times] = await Promise.all([allUsers(), signInTimes()]);
    return json(200, {
      partial: users.partial || times.partial,
      people: users.list.map(u => ({
        id: u.id, name: u.name || [u.first_name, u.last_name].filter(Boolean).join(' '), email: u.email, joined: u.created_at, last: u.last_sign_in_at,
        verified: !!u.email_verified, removed: isRemoved(u), self: u.id === me.id, times: (times.by[u.id] || []).reverse(),
      })),
    });
  },
};

async function allUsers() {
  const list = [];
  let after = '';
  for (let page = 0; page < 20; page++) {
    const r = await workos('GET', '/user_management/users?limit=100' + (after ? '&after=' + encodeURIComponent(after) : ''));
    list.push(...r.data);
    after = (r.list_metadata || {}).after;
    if (!after) return { list, partial: false };
  }
  return { list, partial: true };
}

/* The service answers for 30 days at a time, oldest first. */
async function signInTimes(now = Date.now()) {
  const by = Object.create(null), day = 864e5;
  const spans = await Promise.all([[90, 60], [60, 30], [30, 0]].map(async ([from, to]) => {
    const got = [], start = new Date(now - from * day + (from === 90 ? 60000 : 0)).toISOString(), end = new Date(now - to * day).toISOString();
    let after = '';
    for (let page = 0; page < 20; page++) {
      const r = await workos('GET', '/events?events[]=session.created&limit=100&range_end=' + end + (after ? '&after=' + encodeURIComponent(after) : '&range_start=' + start));
      got.push(...r.data);
      after = (r.list_metadata || {}).after;
      if (!after) return { got, partial: false };
    }
    return { got, partial: true };
  }));
  spans.forEach(s => s.got.forEach(e => { (by[e.data.user_id] = by[e.data.user_id] || []).push(e.created_at); }));
  return { by, partial: spans.some(s => s.partial) };
}

/* A page on another site cannot act for a signed-in visitor: the browser names where a request came from. */
const sameSite = request => {
  try { return new URL(request.headers.get('origin')).host === (request.headers.get('x-forwarded-host') || request.headers.get('host')); }
  catch (e) { return false; }
};

export default {
  async fetch(request) {
    const action = new URL(request.url).pathname.split('/').pop();
    const actions = request.method === 'POST' ? POST : request.method === 'GET' ? GET : {};
    if (!Object.hasOwn(actions, action)) return fail(404, 'Not found.');
    try {
      let body = {};
      if (request.method === 'POST') {
        if (!sameSite(request)) return fail(403, 'That request came from another site.');
        if (!/^application\/json\b/.test(request.headers.get('content-type') || '')) return fail(415, 'Send JSON.');
        const raw = await request.text();
        if (raw.length > 4096) return fail(413, 'That request was too long.');
        try { body = JSON.parse(raw); } catch (e) { return fail(400, 'That request was incomplete.'); }
        if (!body || typeof body !== 'object') return fail(400, 'That request was incomplete.');
      }
      return await actions[action](request, body);
    } catch (e) {
      console.error(action + ':', e.message);   // the service's status only, never an address or a password
      return fail(503, 'Sign-in is not available right now. Please try again in a few minutes.');
    }
  },
};
