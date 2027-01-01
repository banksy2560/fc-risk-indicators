/* The gate. It runs before every request, files and data included, and lets a visitor through only when signed in.
   Anything not named here is closed, so a new page or data file is closed without anyone having to remember it. */
import { sessionAllowed } from './api/_auth.js';

const OPEN = new Set(['/login', '/signup', '/verify', '/reset', '/robots.txt']);
const OPEN_ASSET = /^\/assets\/(app|boot|common|auth|funnel-sans|funnel-display|icon|apple-touch-icon|og)\.[0-9a-f]{8}\.(css|js|woff2|svg|png)$/;
const OPEN_API = /^\/api\/auth\/[a-z-]+$/;   // the endpoint makes its own checks

export default async function proxy(request) {
  const url = new URL(request.url), path = url.pathname;
  if (OPEN.has(path) || OPEN_ASSET.test(path) || OPEN_API.test(path)) return;
  let allowed;
  try { allowed = await sessionAllowed(request); }
  catch (e) {
    console.error('gate:', e.message);
    return new Response('Sign-in is not available right now. Please try again in a few minutes.',
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '60' } });
  }
  if (allowed) return;
  if (/^\/(data|assets|api)\//.test(path) || !['GET', 'HEAD'].includes(request.method))
    return Response.json({ error: 'signed_out' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const to = new URL('/login', url);
  if (path !== '/' || url.search) to.searchParams.set('next', path + url.search);
  return new Response(null, { status: 302, headers: { Location: to.pathname + to.search, 'Cache-Control': 'no-store' } });
}
