/* Accounts: the parts shared by the gate (proxy.js) and the sign-in endpoint (api/auth/[action].js).
   WorkOS keeps the accounts, the passwords and the emails. Nothing here stores or logs a password.
   Needs three environment variables on Vercel, never in the repository:
   WORKOS_API_KEY (the only secret), WORKOS_CLIENT_ID and OWNER_EMAIL. */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION = '__Host-fc_session';
export const PENDING = '__Host-fc_pending';
export const SESSION_DAYS = 7;
const RECHECK_MS = 60 * 1000;   // how long the gate trusts its last look at an account, so removing access takes up to a minute

export class ServiceError extends Error {
  constructor(status, body) {
    const why = [(body || {}).code, (body || {}).required_scope].filter(v => /^[\w:.-]{1,60}$/.test(v || '')).join(' ');   // the service's own names only
    super('account service ' + status + (why ? ' ' + why : '')); this.status = status; this.body = body || {};
  }
}

const env = name => {
  const v = process.env[name];
  if (!v) throw new Error(name + ' is missing');
  return v;
};

export async function workos(method, path, body) {
  let r;
  try {
    r = await fetch((process.env.WORKOS_API_URL || 'https://api.workos.com') + path, {
      method, signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + env('WORKOS_API_KEY'), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (e instanceof TypeError || e.name === 'TimeoutError') throw new ServiceError(503);
    throw e;
  }
  const data = await r.json().catch(() => ({}));
  // our own key was refused, or isn't allowed to do this: that is an outage to log, never a mistake to blame on the visitor
  if (r.status === 401 && !data.code && (!data.error || data.error === 'invalid_client')) throw new ServiceError(502, data);
  if (r.status === 403 && ['insufficient_scope', 'route_not_allowed'].includes(data.code)) throw new ServiceError(502, data);
  if (!r.ok) throw new ServiceError(r.status, data);
  return data;
}

export const authenticate = fields => workos('POST', '/user_management/authenticate',
  { client_id: env('WORKOS_CLIENT_ID'), client_secret: env('WORKOS_API_KEY'), ...fields });
export const getUser = id => workos('GET', '/user_management/users/' + encodeURIComponent(id));
export const setMetadata = (id, metadata) => workos('PUT', '/user_management/users/' + encodeURIComponent(id), { metadata });

/* ---------- the session cookie: who signed in and when, signed so that it cannot be changed or made up ---------- */
/* the signing key is made from the API key, so there is one secret to look after; a new API key signs everyone out */
const sign = text => createHmac('sha256', createHmac('sha256', env('WORKOS_API_KEY')).update('fc-session-v1').digest()).update(text).digest('base64url');

export function makeSession(userId, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ u: userId, t: now })).toString('base64url');
  return body + '.' + sign(body);
}

export function readSession(request, now = Date.now()) {
  const [body, mac, extra] = (cookies(request)[SESSION] || '').split('.');
  if (!body || !mac || extra !== undefined) return null;
  const want = Buffer.from(sign(body)), got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString());
    return typeof s.u === 'string' && s.t <= now + 60000 && now - s.t < SESSION_DAYS * 864e5 ? s : null;
  } catch (e) { return null; }
}

export function cookies(request) {
  const out = Object.create(null);
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0) out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return out;
}
export const cookie = (name, value, seconds) => `${name}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;

/* ---------- may this account open the site? ----------
   access "removed" is set by the owner. valid_from is set by a password reset and by removing access:
   sessions that began before it no longer count. */
export const isRemoved = user => (user.metadata || {}).access === 'removed';
export const isOwner = user => !!user.email_verified && user.email.toLowerCase() === env('OWNER_EMAIL').toLowerCase();
export const mayOpen = (user, session) => !!user.email_verified && !isRemoved(user) &&
  session.t >= Number((user.metadata || {}).valid_from || 0);

/* The signed-in account, looked up now. Null when there is no valid session. Throws when the service cannot be reached. */
export async function currentUser(request) {
  const session = readSession(request);
  if (!session) return null;
  try {
    const user = await getUser(session.u);
    return mayOpen(user, session) ? user : null;
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

/* The same question for the gate, which asks it for every file: an answer is kept for a minute. */
const seen = new Map();
export async function sessionAllowed(request, now = Date.now()) {
  const session = readSession(request, now);
  if (!session) return false;
  let known = seen.get(session.u);
  if (!known || Math.abs(now - known.at) >= RECHECK_MS) {
    if (seen.size > 5000) seen.clear();
    known = { at: now, user: getUser(session.u).catch(e => { if (e.status === 404) return null; throw e; }) };
    seen.set(session.u, known);
    known.user.catch(() => seen.delete(session.u));   // a failed look is never kept
  }
  const user = await known.user;
  return !!user && mayOpen(user, session);
}
