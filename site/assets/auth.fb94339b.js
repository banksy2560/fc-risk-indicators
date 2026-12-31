/* The sign-in pages: sends a form to /api/auth/*, shows what went wrong beside it, and goes back to the page first asked for. */
(function () {
'use strict';
const $ = FC.$, params = new URLSearchParams(location.search);
/* only an address on this site may follow a sign-in; the part after # never reaches the server, so it is carried here */
const next = (() => {
  try {
    const u = new URL(params.get('next') || '/', location.origin);
    if (u.origin !== location.origin || /^\/(login|signup|verify|reset|api)\b/.test(u.pathname)) return '/';
    return u.pathname + u.search + (u.hash || location.hash);
  } catch (e) { return '/'; }
})();
const to = path => path + (next === '/' ? '' : '?next=' + encodeURIComponent(next));
FC.$$('[data-keep]').forEach(a => { a.href = to(a.getAttribute('href')); });

if (params.has('changed')) { const n = $('#note'); if (n) { n.textContent = 'Your password is changed. Sign in with the new one.'; n.hidden = false; } }

let token = '';
if ($('#choose')) {
  token = params.get('token') || '';
  if (token) {   // the link works once, so it does not stay in the address bar or the history
    history.replaceState(null, '', '/reset');
    $('#ask').hidden = true; $('#choose').hidden = false;
  }
}

FC.$$('[data-show]').forEach(box => box.addEventListener('change', () => {
  $('#password', box.closest('form')).type = box.checked ? 'text' : 'password';
}));

const after = {
  site: () => location.replace(next),
  verify: () => location.assign(to('/verify')),
  login: () => location.replace('/login?changed'),
  sent: () => { $('#ask').hidden = true; const s = $('#sent'); s.hidden = false; s.focus(); },
};

FC.$$('form[data-auth]').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const button = $('button[type=submit]', form), err = $('.autherr', form);
  if (button.disabled) return;
  const say = (message, field) => {
    err.textContent = message;
    const input = field && form.elements[field];
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
  };
  err.textContent = '';
  FC.$$('[aria-invalid]', form).forEach(i => i.removeAttribute('aria-invalid'));
  const body = Object.fromEntries(new FormData(form));
  if (form.dataset.auth === 'reset') body.token = token;
  button.disabled = true;
  try {
    const r = await fetch('/api/auth/' + form.dataset.auth, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (r.ok && after[d.next]) { after[d.next](); setTimeout(() => { button.disabled = false; }, 4000); return; }
    button.disabled = false;
    say(d.error || 'That didn’t work. Try again.', d.field);
  } catch (e2) {
    button.disabled = false;
    say('We couldn’t reach the site. Check your connection, then try again.');
  }
}));
})();
