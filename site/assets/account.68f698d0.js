/* The account page: who is signed in, sign out, and for the owner the people who have accounts. */
(function () {
'use strict';
const $ = FC.$, esc = FC.esc;
const when = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' });
const day = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium' });
const show = (f, t) => t ? f.format(new Date(t)) : '';
const call = async (action, body) => {
  const r = await fetch('/api/auth/' + action, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const d = await r.json();
  if (r.status === 401) { FC.signIn(); return new Promise(() => {}); }
  if (!r.ok) throw new Error(d.error);
  return d;
};

$('#signout').addEventListener('click', async () => {
  try { await call('logout', {}); location.replace('/login'); }
  catch (e) { FC.toast('That didn’t work. Try again.'); }
});

let people = [];
function row(p) {
  const n = p.times.length;
  const state = p.removed ? '<span class="cite warn">Access removed</span>' : !p.verified ? '<span class="cite">Email not confirmed</span>' : p.self ? '<span class="cite">You</span>' : '';
  return '<li class="person"><div><p class="pname">' + esc(p.name || p.email) + ' ' + state + '</p>' + (p.name ? '<p class="pmail">' + esc(p.email) + '</p>' : '') + '</div>' +
    '<div><p>' + (p.last ? 'Last signed in ' + esc(show(when, p.last)) : 'Has never signed in') + '</p><p class="caption">Joined ' + esc(show(day, p.joined)) + '</p>' +
    (n ? '<details><summary>' + FC.num(n) + (n === 1 ? ' sign-in' : ' sign-ins') + ' in 90 days</summary><ul class="times">' + p.times.map(t => '<li>' + esc(show(when, t)) + '</li>').join('') + '</ul></details>' : '') + '</div>' +
    (p.self ? '' : '<button type="button" class="btn" data-id="' + esc(p.id) + '" aria-label="' + (p.removed ? 'Restore access for ' : 'Remove access for ') + esc(p.name || p.email) + '">' + (p.removed ? 'Restore access' : 'Remove access') + '</button>') + '</li>';
}
function draw(d) {
  people = d.people.sort((a, b) => String(b.last || '').localeCompare(String(a.last || '')));
  const open = people.filter(p => !p.removed && p.verified).length;
  $('#people-sum').textContent = FC.num(open) + (open === 1 ? ' person' : ' people') + ' can open the site. Newest sign-in first.' + (d.partial ? ' There are more than this page can list.' : '');
  $('#people-list').innerHTML = people.map(row).join('');
}
$('#people-list').addEventListener('click', async e => {
  const b = e.target.closest('button[data-id]'); if (!b) return;
  const p = people.find(x => x.id === b.dataset.id); b.disabled = true;
  try {
    await call('access', { id: p.id, allow: p.removed });
    draw(await call('people'));
    const again = $('button[data-id="' + p.id + '"]'); if (again) again.focus();
    FC.toast(p.removed ? 'Access restored' : 'Access removed. It takes up to a minute.');
  } catch (err) { b.disabled = false; FC.toast(err.message || 'That didn’t work. Try again.'); }
});

(async () => {
  try {
    const me = await call('me');
    $('#who').innerHTML = '<span>You’re signed in as ' + esc(me.name || me.email) + '</span>' + (me.name ? '<span>' + esc(me.email) + '</span>' : '');
    if (!me.owner) return;
    $('#people').hidden = false;
    $('#people-sum').textContent = 'Loading people';
    try { draw(await call('people')); }
    catch (e) { $('#people-sum').textContent = 'The list couldn’t be loaded. Load the page again to retry.'; }
  } catch (e) { $('#who').textContent = 'Your account couldn’t be loaded. Load the page again to retry.'; }
})();
})();
