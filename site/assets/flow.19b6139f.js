/* The catalogue as a flow. One state S, six views: all, dom (domain), t (typology), i (red flag), c (control), q (typed words).
   The address holds the state: /browse#ID&sel=ID&from=ID&cb=product~channel, #d=domain, #q=words. */
(async function () {
'use strict';
const { $, $$, esc } = FC;
let X;
try { X = await FC.loadIndex(); } catch (e) { document.documentElement.removeAttribute('data-deep'); FC.fail(); return; }
const { TM, IM, CM, labels: lab } = X;
const panel = $('#panel'), stage = $('#stage'), cards = $('#cards'), under = $('#under'), foot = $('#stagefoot'), sheet = $('#sheet'), sheetBody = $('#sheetbody');
const phone = matchMedia('(width<840px)'), side = matchMedia('(width>=1200px)');
const cnt = (n, w) => FC.num(n) + ' ' + (n === 1 ? w : w.replace(/y$/, 'ie') + 's');
const lower = s => /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;   // leaves AUSTRAC and ATM alone
const calm = () => FC.input === 'kbd' || !FC.motion.moving();
const KINDS = [['TXN', 'Transactions'], ['BEH', 'Behaviour'], ['PRD', 'Product and channel'], ['CPT', 'Counterparties'], ['DOC', 'Documents'], ['TYP', 'Specific to the crime'], ['CUS', 'Customer profile'], ['GEO', 'Geography'], ['OWN', 'Ownership']];
/* the same kinds in fewer words, for a phone */
const BRIEF = { PRD: 'Product', TYP: 'Crime-specific', CUS: 'Customer' };
const TYPES = ['preventive', 'detective', 'corrective', 'governance'];
const SHORT = { human_trafficking_modern_slavery: 'Human trafficking', other_predicate: 'Other offences', cyber_enabled: 'Cyber-enabled' };
const SEV = { high: 0, medium: 1, low: 2 }, FOLD = 20, NEAR = 7;
const kindOf = id => id.split('-')[1];
const TRY = ['Student account suddenly busy', 'Cash deposits just under a limit', 'Elderly customer, new payee', 'Invoice does not match the goods'];

/* ---------- state and address ---------- */
let HOME = '', S = { v: 'all' }, CB = null, cur = null, tok = 0, asked = null, open = {}, paths = [];
const slug = d => d.replace(/_/g, '-'), undom = s => X.domains.find(d => slug(d) === s || d === s);
const clip = q => Array.from(q.trim()).slice(0, 200).join('');   // whole characters, so half an emoji never reaches the address
function parse(hash) {
  let h = hash.replace(/^#/, ''); const o = Object.create(null);
  if (!/[&=]/.test(h)) try { h = decodeURIComponent(h); } catch (e) {}   // some mail and chat apps encode the & and =
  h.split('&').forEach((p, n) => {
    const at = p.indexOf('='); let k = at < 0 ? '' : p.slice(0, at), v = at < 0 ? p : p.slice(at + 1);
    try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) {}   // a stray % is an unknown entry, not an error
    if (at < 0) { if (!n) o.id = v; } else o[k] = v;
  });
  const id = o.t || o.id || '', cb = o.cb == null ? null : (([p, c]) => ({ p: Object.hasOwn(lab.cp, p) ? p : '', c: Object.hasOwn(lab.cc, c || '') ? c : '' }))(o.cb.split('~'));
  const from = TM[o.from] ? o.from : '';
  if (o.q != null && o.q.trim()) return { s: { v: 'q', q: clip(o.q) }, cb };
  if (o.d) return undom(o.d) ? { s: { v: 'dom', id: undom(o.d) }, cb } : { s: { v: 'miss', id: o.d }, cb };
  if (TM[id]) return { s: { v: 't', id, sel: o.sel || '' }, cb };
  if (IM[id]) return { s: { v: 'i', id, sel: o.sel || '', from }, cb };
  if (CM[id]) return { s: { v: 'c', id, sel: o.sel || '', from }, cb };
  return id && !document.getElementById(id) ? { s: { v: 'miss', id }, cb } : { s: { v: 'all' }, cb };
}
function address(s, cb) {
  const bits = [];
  if (s.v === 'q') bits.push('q=' + encodeURIComponent(s.q)); else if (s.v === 'dom') bits.push('d=' + slug(s.id)); else if (s.id) bits.push(s.id);
  if (s.sel) bits.push('sel=' + s.sel);
  if (s.from) bits.push('from=' + s.from);
  if (cb) bits.push('cb=' + (cb.c ? cb.p + '~' + cb.c : cb.p || 'any'));
  return bits.length ? '#' + bits.join('&') : '';
}
const url = (s, cb = CB) => '/browse' + address(s, cb);
const same = (a, b) => a.v === b.v && a.id === b.id && a.q === b.q;
/* what is on screen, so that jumping to a section of the page does not redraw the flow */
let shown = ''; const screen = () => location.pathname + address(Object.assign({}, S, { sel: '' }), CB);
const keepY = () => history.replaceState({ y: Math.round(scrollY) }, '');
let yTimer = 0; const yLater = () => { clearTimeout(yTimer); yTimer = setTimeout(keepY, 250); };
history.scrollRestoration = 'manual'; addEventListener('pagehide', keepY); addEventListener('scroll', yLater, { passive: true });
/* s: where to go; cb: the consumer bank view, or null; swap: change this step of the history instead of adding one */
function go(s, cb = CB, swap) {
  clearTimeout(yTimer); keepY();
  history[swap && location.pathname === '/browse' ? 'replaceState' : 'pushState'](null, '', '/browse' + (location.pathname === '/browse' ? location.search : '') + address(s, cb));
  CB = cb; S = s; return render(!swap);
}
async function moved_to(e) {
  clearTimeout(yTimer);
  if (location.pathname === '/' && !HOME) { location.reload(); return; }   // this document has no front page in it
  const r = parse(location.hash); if (e.type === 'hashchange' && screen() === shown && (S.sel || '') === (r.s.sel || '')) return;
  const was = S.sel || ''; CB = r.cb; S = r.s;
  if (screen() === shown) { if ((S.sel || '') !== was) select(S.sel); return; }
  const y = history.state && history.state.y; await render(e.type === 'hashchange'); if (y != null) scrollTo(0, y);
}
['popstate', 'hashchange'].forEach(t => addEventListener(t, moved_to));
/* links to the catalogue move in place; a new tab, a copied link or no script still works from the same address */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/browse"]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); const u = new URL(a.href), r = parse(u.hash);
  if (sheet.open) sheet.close();
  /* the consumer bank view stays on inside the catalogue; the header and the examples start fresh */
  go(r.s, r.cb || (a.closest('main') && !a.closest('.tries') ? CB : null));
});

/* ---------- the flow ---------- */
const flow = FC.stream(stage, {
  label: 'Flow from typologies through red flags to controls',
  onpick(k) {
    const n = flow.node(k);
    if (n.more) { open[n.more] = true; draw(); const f = $$('.st-n[data-c="' + n.c + '"]', stage)[FOLD]; if (f && FC.input === 'kbd') f.focus(); return; }
    if (n.href) return;                       // a link: the handler above moves to it
    if (n.only) { hold = hold === k ? null : k; flow.light(hold ? n.only : null); flow.mark(hold); return; }
    select(n.sel === S.sel ? '' : n.sel);
  },
  onhover(k) { if (S.sel || hold) return; const n = k && flow.node(k); flow.light(n && !n.more ? n.only || (p => p.p[n.c] === k) : null); },
  ontap(k) { if (k === null) { if (hold) { hold = null; flow.light(null); flow.mark(null); } else if (S.sel) select(''); return; } const c = $('#cards .card[data-k="' + k + '"]'); if (c) scrollTo({ top: scrollY + c.getBoundingClientRect().top - stage.getBoundingClientRect().height - 16, behavior: calm() ? 'auto' : 'smooth' }); }
});
let hold = null;
const cbHit = t => !CB || t.x || (t.cn.r && (!CB.p || t.cn.p.includes(CB.p)) && (!CB.c || t.cn.c.includes(CB.c)));
const inView = () => X.T.filter(t => cbHit(t) && (S.v !== 'dom' || t.d === S.id));
const byName = map => (a, b) => map[a].n.localeCompare(map[b].n);
function typeCol() { return { head: 'Controls', side: phone.matches ? 'l' : 'r', x: W => phone.matches ? W - 6 : W - 114, w: () => phone.matches ? 88 : 104, gap: 20, nodes: TYPES.map(t => ({ k: t, l: lab.ct[t], sr: ' controls', only: p => CM[p.c].t === t })) }; }
function kindCol() {
  const ph = phone.matches, tight = ph && (S.v === 'dom' || stage.clientWidth < 330);   // no room for a third set of names
  return { head: ph ? '' : 'Kinds of red flag', side: 'r', x: W => W * (!ph ? .6 : tight ? .68 : .46), w: tight ? null : () => ph ? 112 : 152, gap: 12, nodes: KINDS.map(([k, l]) => ({ k, l: ph && BRIEF[k] || l, only: p => kindOf(p.i) === k })) }; }
/* long columns stop at FOLD rows; the rest share one band that keeps its stream until it is opened */
function fold(name, ids, what) {
  if (open[name] || ids.length <= FOLD + 2) return { keep: ids, map: id => id, more: null };
  const keep = new Set(ids.slice(0, FOLD)); if (S.sel) ids.includes(S.sel) && keep.add(S.sel);
  return { keep: ids.filter(i => keep.has(i)), map: id => keep.has(id) ? id : '+' + name, more: { k: '+' + name, l: 'Show all ' + FC.num(ids.length) + ' ' + what, more: name } };
}
const ctlNodes = ids => ids.sort((a, b) => TYPES.indexOf(CM[a].t) - TYPES.indexOf(CM[b].t) || byName(CM)(a, b)).map((c, i, l) => ({ k: c, l: CM[c].n, sel: c, g: i && CM[l[i - 1]].t === CM[c].t ? '' : lab.ct[CM[c].t] }));
const mini = () => phone.matches && S.v !== 'all' && S.v !== 'dom';
function model() {
  const cols = [], ph = phone.matches; paths = [];
  const each = (ts, fn) => ts.forEach(t => X.L[t.id].forEach(([i, cs]) => cs.forEach(c => { const p = fn(t, i, c); if (p) paths.push({ t: t.id, i, c, p }); })));
  if (S.v === 'all') {
    const ts = inView();
    cols.push({ head: 'Domains', side: ph ? 'r' : 'l', x: () => ph ? 0 : 188, w: W => ph ? Math.min(168, W * .44) : 176, gap: 4, nodes: X.domains.map(d => ({ k: d, l: SHORT[d] || lab.dom[d], href: url({ v: 'dom', id: d }), sr: ', ' + cnt(ts.filter(t => t.d === d).length, 'typology') })) });
    if (!ph) cols.push({ head: cnt(ts.length, 'typology'), x: W => 188 + (W * .6 - 188) * .42, gap: 1.5, min: 1.5, nodes: ts.slice().sort((a, b) => X.domains.indexOf(a.d) - X.domains.indexOf(b.d)).map(t => ({ k: t.id, l: '' })) });
    cols.push(kindCol(), typeCol());
    each(ts, (t, i, c) => ph ? [t.d, kindOf(i), CM[c].t] : [t.d, t.id, kindOf(i), CM[c].t]);
  } else if (S.v === 'dom') {
    const ts = inView().sort((a, b) => a.n.localeCompare(b.n));
    cols.push({ head: cnt(ts.length, 'typology'), side: 'r', x: () => 0, w: W => ph ? W * .56 : W * .38, gap: 4, nodes: ts.map(t => ({ k: t.id, l: t.n, href: url({ v: 't', id: t.id }) })) }, kindCol(), typeCol());
    each(ts, (t, i, c) => [t.id, kindOf(i), CM[c].t]);
  } else if (S.v === 't') {
    const inds = cur.ind, cs = [...new Set(inds.flatMap(i => i.c))];
    cols.push({ head: 'Typology', x: () => 0, cap: 260, nodes: [{ k: cur.id, l: '' }] },
      { head: cnt(inds.length, 'red flag'), side: 'r', x: W => W * (ph ? .36 : .15), w: W => W * .36, gap: 6, cap: 60, nodes: inds.map(i => ({ k: i.id, l: i.n, sel: i.id })) },
      { head: cnt(cs.length, 'control'), side: 'r', x: W => ph ? W - 6 : W * .7, w: W => W * .3 - 12, gap: 4, cap: 52, nodes: ctlNodes(cs) });
    inds.forEach(i => i.c.forEach(c => paths.push({ t: cur.id, i: i.id, c, p: [cur.id, i.id, c] })));
  } else if (S.v === 'i') {
    const ts = X.indTyps[S.id].slice().sort(byName(TM)), cs = [...new Set(ts.flatMap(t => X.L[t].find(r => r[0] === S.id)[1]))], F = fold('t', ts, 'typologies');
    cols.push({ head: cnt(ts.length, 'typology'), side: 'r', x: () => 0, w: W => W * .34, gap: 4, cap: 60, nodes: F.keep.map(t => ({ k: t, l: TM[t].n, href: url({ v: 't', id: t, sel: S.id }) })).concat(F.more || []) },
      { head: 'This red flag', x: W => W * .5, cap: 260, nodes: [{ k: S.id, l: '' }] },
      { head: cnt(cs.length, 'control'), side: 'r', x: W => ph ? W - 6 : W * .7, w: W => W * .3 - 12, gap: 4, cap: 52, nodes: ctlNodes(cs) });
    ts.forEach(t => X.L[t].find(r => r[0] === S.id)[1].forEach(c => paths.push({ t, i: S.id, c, p: [F.map(t), S.id, c] })));
  } else if (S.v === 'c') {
    const ts = X.ctlTyps[S.id].slice().sort(byName(TM)), is = [...new Set(ts.flatMap(t => X.ctlInds[S.id][t]))].sort((a, b) => X.ctlTyps[S.id].filter(t => X.ctlInds[S.id][t].includes(b)).length - X.ctlTyps[S.id].filter(t => X.ctlInds[S.id][t].includes(a)).length || byName(IM)(a, b));
    const F = fold('t', ts, 'typologies'), G = fold('i', is, 'red flags');
    cols.push({ head: cnt(ts.length, 'typology'), side: 'r', x: () => 0, w: W => W * .3, gap: 4, cap: 60, nodes: F.keep.map(t => ({ k: t, l: TM[t].n, href: url({ v: 't', id: t, sel: S.id }) })).concat(F.more || []) },
      { head: cnt(is.length, 'red flag'), side: 'r', x: W => W * (ph ? .5 : .44), w: W => W * .36, gap: 4, cap: 60, nodes: G.keep.map(i => ({ k: i, l: IM[i].n, sel: i })).concat(G.more || []) },
      { head: 'This control', x: W => W - 6, cap: 260, nodes: [{ k: S.id, l: '' }] });
    ts.forEach(t => X.ctlInds[S.id][t].forEach(i => paths.push({ t, i, c: S.id, p: [F.map(t), G.map(i), S.id] })));
  } else if (S.v === 'q' && asked && asked.near.length) {
    const { near, tops } = asked;
    const cs = [];
    near.forEach(h => h.at.forEach(([t]) => { if (tops.includes(t)) X.L[t].find(r => r[0] === h.i)[1].forEach(c => { cs.push(c); paths.push({ t, i: h.i, c, p: ['you', h.i, t, c] }); }); }));
    const ctl = [...new Set(cs)];
    cols.push({ head: 'You', x: () => 0, cap: 220, nodes: [{ k: 'you', l: '' }] },
      { head: ph ? cnt(near.length, 'red flag') : 'Red flags that match', side: 'r', x: W => W * (ph ? .25 : .08), w: W => W * .27, gap: 16, cap: 64, nodes: near.map(h => ({ k: h.i, l: IM[h.i].n, sel: h.i })) },
      { head: ph ? '' : 'Typologies they appear in', side: 'r', x: W => W * (ph ? .62 : .41), w: W => W * .25, gap: 16, cap: 72, nodes: tops.map(t => ({ k: t, l: TM[t].n, href: url({ v: 't', id: t }) })) },
      { head: cnt(ctl.length, 'control'), side: 'r', x: W => ph ? W - 6 : W * .73, w: W => W * .27 - 12, gap: 4, cap: 52, nodes: ctlNodes(ctl) });
  }
  return { cols, paths, mini: mini(), minH: mini() ? 208 : ph ? 560 : side.matches ? Math.max(560, Math.min(innerHeight, 1100) - 250) : 620 };
}
function draw() {
  if (stage.hidden) stage.hidden = false;   // so it has a width to measure
  hold = null;
  const m = model(); stage.hidden = !m.paths.length; foot.hidden = !m.paths.length;
  if (m.paths.length) { flow.draw(m); if (S.sel) { flow.light(picks(S.sel)); flow.mark(S.sel); } }
}
const picks = id => p => p.i === id || p.c === id || p.t === id;

/* ---------- what a reader reads ---------- */
const prov = '<p class="prov">AI-drafted and unreviewed.</p>';
const sig = s => s ? '<p class="sigline">Signal strength: <b>' + esc(FC.SEV[s] || s) + '</b> <span class="quiet">(indicative, not a risk score)</span></p>' : '';
const tags = (arr, map) => arr.length ? '<p class="chips">' + arr.map(v => '<span class="chip">' + esc((map && map[v]) || v) + '</span>').join('') + '</p>' : '';
const kick = (k, id) => '<p class="kindline k-' + k + '">' + { t: 'Typology', i: 'Red flag', c: 'Control' }[k] + ' <span class="did">' + esc(id) + '</span></p>';
const list = (items, cls) => '<ul class="lst' + (cls ? ' ' + cls : '') + '">' + items.join('') + '</ul>';
const tLink = (t, sel) => '<li><a href="' + url({ v: 't', id: t, sel }) + '" dir="auto">' + esc(TM[t].n) + '</a></li>';
const cBtn = c => '<li><button type="button" class="ctl" data-open="' + c + '"><span dir="auto">' + esc(CM[c].n) + '</span><small>' + esc(lab.ct[CM[c].t] || '') + '</small></button></li>';
const iBtn = i => '<li><button type="button" class="linkbtn" data-open="' + i + '" dir="auto">' + esc(IM[i].n) + '</button></li>';
function also(kind, id, here) {
  const all = (kind === 'i' ? X.indTyps : X.ctlTyps)[id] || [], rest = all.filter(t => t !== here).sort(byName(TM));
  if (!rest.length) return here ? '<h3>Other typologies</h3><p class="quiet">Used only in this typology.</p>' : '';
  return '<h3>' + (here ? 'Also used in ' : 'Used in ') + cnt(rest.length, 'typology') + '</h3>' + list(rest.slice(0, 5).map(t => tLink(t, id))) +
    (rest.length > 5 ? '<details><summary>Show the other ' + FC.num(rest.length - 5) + '</summary>' + list(rest.slice(5).map(t => tLink(t, id))) + '</details>' : '') +
    (S.id === id ? '' : '<p class="xref"><a href="' + url({ v: kind, id, from: S.v === 't' ? S.id : '' }) + '">See the whole flow for this ' + (kind === 'i' ? 'red flag' : 'control') + '</a></p>');
}
/* detail for a red flag or a control, worded for the typology on screen when there is one */
async function detail(id, tid, short) {
  const k = IM[id] ? 'i' : 'c', t = tid && await FC.getJSON('/data/t/' + tid + '.json'), r = await FC.getJSON('/data/' + k + '/' + id + '.json');
  const n = t && (k === 'i' ? t.ind : t.ctl).find(x => x.id === id);
  if (k === 'i') return kick('i', id) + '<h2 dir="auto">' + esc(n ? n.n : r.n) + '</h2>' + prov + (n && n.cn ? '<p class="quiet">Catalogue name: ' + esc(n.cn) + '</p>' : '') + sig(n ? n.s : r.s) +
    (n && n.cx ? '<h3>How it shows up in this typology</h3><p>' + esc(n.cx) + '</p>' : '') + (r.ds ? '<h3>What it is</h3><p>' + esc(r.ds) + '</p>' : '') +
    ((n ? n.fp : r.fp) ? '<h3>What else it could be</h3><p>' + esc(n ? n.fp : r.fp) + '</p>' : '') +
    (n ? '<h3>Controls that can mitigate it here</h3>' + list(n.c.map(cBtn), 'ctls') : '') + (short ? '' : also('i', id, tid));
  const here = t && t.ind.filter(i => i.c.includes(id));
  return kick('c', id) + '<h2 dir="auto">' + esc(r.n) + '</h2>' + prov + tags([lab.ct[r.t] || r.t, lab.im[r.im] || r.im].filter(Boolean)) + (r.ds ? '<h3>What it is</h3><p>' + esc(r.ds) + '</p>' : '') +
    (r.aka && r.aka.length ? '<h3>Also known as</h3><p>' + esc(r.aka.join('; ')) + '</p>' : '') +
    (here && here.length ? '<h3>Mitigates ' + cnt(here.length, 'red flag') + ' here</h3>' + list(here.map(i => '<li><button type="button" class="linkbtn" data-open="' + i.id + '" dir="auto">' + esc(i.n) + '</button></li>')) : '') + (short ? '' : also('c', id, tid));
}
function typologyMore(d) {
  const cn = d.cn, dims = ['ch', 'rl', 'sg', 'pr'].filter(s => d.e[s].length).map(s => '<h4>' + esc(lab.dim[s]) + '</h4>' + tags(d.e[s], lab.tag[s])).join('');
  return '<div class="cols"><section><h2>Sources</h2>' + (d.src.length ? '<ul class="src">' + d.src.map(s => '<li>' + (s.u ? '<a href="' + esc(s.u) + '" rel="noopener">' + esc(s.t) + '</a>' : esc(s.t)) + ' <span class="' + FC.tagCls(s.g) + '">' + esc(s.g) + '</span></li>').join('') + '</ul>' : '<p>No sources listed.</p>') +
    '<p class="quiet">No human has confirmed any citation. <a href="/about#citations">What the tags mean</a></p></section>' +
    '<section><h2>Where it typically shows up <span class="illus">AI-inferred</span></h2>' + (d.st.length || d.sc.length ? '<h4>Stage and sectors</h4>' + tags(d.st.map(s => s[0].toUpperCase() + s.slice(1)).concat(d.sc), lab.sec) : '') + dims +
    '<h4>Consumer bank</h4>' + (cn.r ? d.x ? '<p>Applies across all products.</p>' : tags(cn.p.map(p => lab.cp[p]).concat(cn.c.map(c => lab.cc[c]))) : '<p>Not flagged as relevant to a consumer bank.</p>') +
    (d.rat ? '<p>' + esc(d.rat) + '</p>' : '') + '<p class="quiet">Not any institution’s assessed exposure.</p></section></div>';
}

/* ---------- panel ---------- */
const box = q => '<form class="ask" id="ask" role="search"><div class="combo"><input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="What are you seeing?" value="' + esc(q || '') + '" role="combobox" aria-label="What are you seeing? Describe it, or type a name or ID" aria-expanded="false" aria-controls="qlist" aria-autocomplete="list" aria-keyshortcuts="/"><button type="submit" class="askgo" aria-label="Trace it"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button><ul id="qlist" role="listbox" aria-label="Matching entries" hidden></ul></div><p class="caption">Describe the behaviour, not the customer.</p></form>';
const tries = '<div class="tries" role="group" aria-label="Examples">' + TRY.map(t => '<a class="fchip" href="' + url({ v: 'q', q: t }, null) + '">' + esc(t) + '</a>').join('') + '</div>';
const crumbs = (...l) => '<nav class="crumbs" aria-label="Breadcrumb">' + l.filter(Boolean).map(([t, h]) => '<a href="' + h + '">' + esc(t) + '</a>').join('<span aria-hidden="true">/</span>') + '</nav>';
const every = ['All domains', null], back = () => [every[0], url({ v: 'all' })];
function bankView() {
  const o = (map, any, on) => '<option value="">' + any + '</option>' + Object.keys(map).map(k => '<option value="' + k + '"' + (k === on ? ' selected' : '') + '>' + esc(map[k]) + '</option>').join('');
  const ts = CB ? X.T.filter(t => cbHit(t) && (S.v !== 'dom' || t.d === S.id)) : [], x = ts.filter(t => t.x).length;
  return '<div class="bank"><label class="chk"><input type="checkbox" id="cbon"' + (CB ? ' checked' : '') + '> Consumer bank view</label>' + (CB ? '<div class="cbrow"><div class="field"><label for="cbp">Product</label><select id="cbp">' + o(lab.cp, 'Any product', CB.p) + '</select></div><div class="field"><label for="cbc">Channel</label><select id="cbc">' + o(lab.cc, 'Any channel', CB.c) + '</select></div></div>' +
    '<p class="caption" role="status">' + cnt(ts.length - x, 'typology') + ' relevant to ' + (CB.p ? esc(lab.cp[CB.p]) : 'any product') + ' via ' + (CB.c ? esc(lab.cc[CB.c]) : 'any channel') + (x ? ', plus ' + x + ' that apply across all products' : '') + '. Tags are AI-inferred, not any institution’s assessed exposure.</p>' : '') + '</div>';
}
const bankTag = () => CB ? '<p class="caption banknote">Consumer bank view is on. It narrows the catalogue and its domains, not this page.</p>' : '';
const acts = csv => '<p class="acts"><button type="button" class="btn" data-copy>Copy link</button>' + (csv ? '<button type="button" class="btn" data-csv>Export CSV</button>' : '') + '</p>';
const hint = '<p class="caption hint">Pick a red flag or a control to trace it and read about it.</p>';
const title = n => { document.title = (n ? n + ' | ' : '') + 'Catalogue | FC Risk Indicators'; };
HOME = document.body.dataset.page === 'index' ? document.title : '';

async function render(moved) {
  const my = ++tok, at = location.pathname === '/'; shown = screen(); open = {}; asked = null; act = null; closeSheet();
  document.body.classList.toggle('at-home', at); document.body.classList.toggle('moved', !at); document.body.classList.toggle('has-mini', mini() && (S.v === 't' || S.v === 'q'));
  { const a = $('[data-nav="browse"]'); if (a) { if (at) a.removeAttribute('aria-current'); else a.setAttribute('aria-current', 'page'); } }
  cards.innerHTML = ''; under.innerHTML = ''; panel.setAttribute('aria-busy', 'true');
  const index = $('#index'); if (index) index.hidden = S.v !== 'all' && S.v !== 'miss';
  if (S.v === 'all') {
    if (at && HOME) document.title = HOME; else title('');
    panel.innerHTML = '<h1 class="pagetitle">' + (at ? '<span>Spot the red flag.</span> <span>Find the control.</span>' : 'Every crime, red flag and control, linked') + '</h1><p class="lede">' + cnt(X.T.length, 'typology') + ', ' + cnt(X.I.length, 'red flag') + ' and ' + cnt(X.C.length, 'control') + '. Describe what you are seeing and the flow re-forms around it, or pick a domain.</p>' + box() + tries + bankView() + (at ? '' : acts(true));
    filterIndex();
  } else if (S.v === 'dom') {
    title(lab.dom[S.id]); const ts = inView();
    panel.innerHTML = crumbs(back()) + '<h1 class="pagetitle">' + esc(lab.dom[S.id]) + '</h1><p class="lede">' + (ts.length ? cnt(ts.length, 'typology') + '. Pick one to follow it to its controls.' : 'No typologies in this domain fit that product and channel.') + '</p>' + box() + bankView() + acts(ts.length);
  } else if (S.v === 't') {
    title(TM[S.id].n); let d;
    try { d = await FC.getJSON('/data/t/' + S.id + '.json'); } catch (e) { if (my === tok) fail(); return; }
    if (my !== tok) return;
    cur = Object.assign({}, d, { ind: d.ind.slice().sort((a, b) => SEV[a.s] - SEV[b.s] || a.n.localeCompare(b.n)) });
    panel.innerHTML = crumbs(back(), [lab.dom[d.d], url({ v: 'dom', id: d.d })]) + kick('t', d.id) + '<h1 class="pagetitle" dir="auto">' + esc(d.n) + '</h1><p class="lede">' + esc(d.ds) + '</p>' + box() + bankTag() + acts(true) + hint + '<div id="read" class="detail" aria-live="polite"></div>';
    under.innerHTML = typologyMore(d);
    if (phone.matches) cards.innerHTML = cur.ind.map(i => card(i, d.id)).join('');
  } else if (S.v === 'i' || S.v === 'c') {
    const r = (S.v === 'i' ? IM : CM)[S.id]; title(r.n); let html;
    try { html = await detail(S.id, '', phone.matches); } catch (e) { if (my === tok) fail(); return; }
    if (my !== tok) return;
    panel.innerHTML = crumbs(back(), S.from && [TM[S.from].n, url({ v: 't', id: S.from, sel: S.id })]) + '<div class="detail">' + html.replace('<h2 dir="auto">', '<h1 class="pagetitle" dir="auto">').replace('</h2>', '</h1>') + '</div>' + bankTag() + box() + acts(true) + hint + '<div id="read" class="detail" aria-live="polite"></div>';
    /* the small flow on a phone has no names on it, so what it joins is listed under it */
    if (phone.matches) {
      const cs = [...new Set(X.indTyps[S.id] ? X.indTyps[S.id].flatMap(t => X.L[t].find(l => l[0] === S.id)[1]) : [])], is = S.v === 'c' ? [...new Set(X.ctlTyps[S.id].flatMap(t => X.ctlInds[S.id][t]))].sort(byName(IM)) : [];
      const show = (h, items, cls) => '<h3>' + h + '</h3>' + list(items.slice(0, 8), cls) + (items.length > 8 ? '<details><summary>Show the other ' + FC.num(items.length - 8) + '</summary>' + list(items.slice(8), cls) + '</details>' : '');
      under.innerHTML = '<div class="detail">' + also(S.v, S.id) + (cs.length ? show('Controls that can mitigate it', cs.sort(byName(CM)).map(cBtn), 'ctls') : '') + (is.length ? show('Mitigates ' + cnt(is.length, 'red flag'), is.map(iBtn)) : '') + '</div>';
    }
  } else if (S.v === 'q') {
    title(S.q); panel.innerHTML = crumbs(back()) + '<h1 class="pagetitle small">What you are seeing</h1>' + box(S.q) + bankTag() + '<p class="loading">Matching your words…</p>'; let r;
    try { r = await FC.trace(X, S.q); } catch (e) { if (my === tok) fail(); return; }
    if (my !== tok) return;
    $('.loading', panel).remove();
    if (!r.hits.length) { asked = { near: [] }; panel.insertAdjacentHTML('beforeend', '<div class="notice" id="nohit"><p><strong>' + (r.empty ? 'Those words are too common to trace.' : 'No red flag uses those words.') + '</strong> Try a plainer or more specific word, such as cash, invoice, crypto or coached.</p></div>' + tries); }
    else {
      const near = r.hits.slice(0, NEAR), rank = new Map(); near.forEach(h => h.at.forEach(([t, s]) => rank.set(t, (rank.get(t) || 0) + s)));
      const tops = [...rank].sort((a, b) => b[1] - a[1] || byName(TM)(a[0], b[0])).slice(0, NEAR).map(x => x[0]);
      near.forEach(h => { if (!h.at.some(([t]) => tops.includes(t))) tops.push(h.at[0][0]); });
      asked = { near, tops, all: r.hits, of: rank.size };
      panel.insertAdjacentHTML('beforeend', '<div class="found" role="status"><h2>' + (r.hits.length > near.length ? 'Showing the ' + near.length + ' closest of ' + FC.num(r.hits.length) + ' red flags' : cnt(near.length, 'red flag') + (near.length === 1 ? ' matches' : ' match')) + '</h2><p>This matches your words to the catalogue. No AI model runs here, and a match is not a finding.</p>' +
        (tops.length < rank.size ? '<p class="caption">They appear in ' + cnt(rank.size, 'typology') + '. The flow shows ' + tops.length + '.</p>' : '') +
        (r.used.length ? '<p class="caption">Similar words also used: ' + [...new Set(r.used.map(u => u[0]))].map(a => esc(a) + ' as ' + r.used.filter(u => u[0] === a).map(u => esc(u[1])).join(' or ')).join(', ') + '.</p>' : '') + '</div>' + acts(true) + hint + '<div id="read" class="detail" aria-live="polite"></div>');
      if (r.hits.length > near.length) under.innerHTML = '<section class="rest"><h2>Other red flags that match</h2>' + list(r.hits.slice(NEAR, NEAR + 40).map(h => '<li><a href="' + url({ v: 'i', id: h.i }) + '" dir="auto">' + esc(IM[h.i].n) + '</a></li>')) + '</section>';
      if (phone.matches) {
        const ds = await Promise.all(near.map(h => FC.getJSON('/data/t/' + (h.at.find(([t]) => tops.includes(t)) || h.at[0])[0] + '.json'))).catch(() => null);
        if (my !== tok) return;
        if (ds) cards.innerHTML = near.map((h, n) => card(ds[n].ind.find(i => i.id === h.i), ds[n].id, h.at.filter(([t]) => tops.includes(t)).map(([t]) => t))).join('');
      }
    }
  } else {
    title('Not found');
    panel.innerHTML = crumbs(back()) + '<h1 class="pagetitle">No such entry</h1><div class="notice hashmiss" role="alert"><p><strong>No catalogue entry matches ' + (S.id ? esc(S.id) : 'this address') + '.</strong> The link may be mistyped, or the entry may have been renamed.</p></div>' + box();
  }
  panel.removeAttribute('aria-busy');
  draw(); wireBox();
  if (moved) { scrollTo(0, 0); const h = $('h1', panel); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  if (S.sel) { const id = S.sel; if (!valid(id)) { S.sel = ''; history.replaceState(null, '', location.pathname + location.search + address(S, CB)); } else read(id, true); }
  follow();
}
function fail() { panel.removeAttribute('aria-busy'); panel.innerHTML = crumbs(back()) + '<h1 class="pagetitle">Could not load this entry</h1><div class="notice failrow" role="alert"><p>Check your connection, then try again.</p><button type="button" class="btn" data-retry>Retry</button></div>'; stage.hidden = true; foot.hidden = true; }

/* ---------- selecting ---------- */
const valid = id => paths.some(picks(id)) && (IM[id] || CM[id]);
const home = id => S.v === 't' ? S.id : S.v === 'q' ? (paths.find(picks(id)) || {}).t : '';
function select(id) {
  S = Object.assign({}, S, { sel: id }); history.replaceState(null, '', location.pathname + location.search + address(S, CB));
  if (id && !flow.node(id)) draw(); else { flow.light(id ? picks(id) : null); flow.mark(id || null); }
  read(id);
}
let arriving = true;
async function read(id, quiet) {
  const el = $('#read'); if (el && !id) { el.innerHTML = ''; return; }
  if (!id) return;
  const show = !quiet || arriving;   // a copied link opens what it names
  if (phone.matches && quiet && IM[id]) { const p = paths.find(picks(id)), c = p && $('#cards .card[data-k="' + p.i + '"]'); if (c) c.scrollIntoView({ block: 'center' }); return; }
  let html; try { html = await detail(id, home(id)); } catch (e) { FC.toast('Could not load that entry'); return; }
  if (S.sel !== id) return;
  if (side.matches) { if (!el) return; el.innerHTML = html + '<p><button type="button" class="btn" data-unselect>Clear selection</button></p>'; if (!quiet) { panel.scrollTo({ top: el.offsetTop - 24, behavior: calm() ? 'auto' : 'smooth' }); if (FC.input === 'kbd') { el.tabIndex = -1; el.focus({ preventScroll: true }); } } }
  else if (show) openSheet(html);
}
/* a card for each red flag, for phones: the flow stays above and lights the one being read */
function card(i, t, ts) {
  return '<article class="card" data-k="' + i.id + '" data-t="' + t + '"><p class="kindline k-i">Red flag</p><h3 dir="auto">' + esc(i.n) + '</h3>' + sig(i.s) + '<p>' + esc(i.cx || i.ds) + '</p>' + (i.fp ? '<p class="quiet">Could also be: ' + esc(lower(i.fp)) + '</p>' : '') +
    '<h4>Controls that can mitigate it</h4>' + list(i.c.map(cBtn), 'ctls') + (ts ? '<h4>Appears in</h4>' + list(ts.map(x => tLink(x, i.id))) : '') + '<button type="button" class="btn quiet" data-open="' + i.id + '">More about this red flag</button></article>';
}
let act = null;
function follow() {
  if (!document.body.classList.contains('has-mini')) return;
  const cs = $$('.card', cards); if (!cs.length) return;
  const line = stage.getBoundingClientRect().bottom + 96; let on = cs[0];
  cs.forEach(c => { if (c.getBoundingClientRect().top < line) on = c; });
  if (act === on) return; act = on;
  cs.forEach(c => c.classList.toggle('on', c === on)); flow.light(p => p.i === on.dataset.k);
}
let fq = 0; addEventListener('scroll', () => { if (!fq) fq = requestAnimationFrame(() => { fq = 0; follow(); }); }, { passive: true });

/* ---------- sheet: details on phones and tablets ---------- */
let over = '';   // the entry the sheet was opened over
function openSheet(html) { over = shown; sheetBody.innerHTML = html; sheetBody.scrollTop = 0; if (!sheet.open) sheet.showModal(); }
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('[data-close]')) sheet.close(); });
sheet.addEventListener('close', () => { if (S.sel && !side.matches && over === screen()) select(''); });
let pull = null; const grip = $('#sheethead');
grip.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pull = { y: e.clientY, t: e.timeStamp }; grip.setPointerCapture(e.pointerId); });
grip.addEventListener('pointermove', e => { if (pull && !calm()) sheet.style.translate = '0 ' + Math.max(0, e.clientY - pull.y) + 'px'; });
['pointerup', 'pointercancel'].forEach(t => grip.addEventListener(t, e => { if (!pull) return; const dy = e.clientY - pull.y, v = dy / Math.max(1, e.timeStamp - pull.t); pull = null; sheet.style.translate = ''; if (t === 'pointerup' && (dy > sheet.offsetHeight * .3 || (dy > 24 && v > .45))) sheet.close(); }));

document.addEventListener('click', async e => {
  const o = e.target.closest('[data-open]');
  if (o) { const id = o.dataset.open, c = o.closest('.card'), my = tok; if (side.matches) { select(id); return; } try { const html = await detail(id, c ? c.dataset.t : S.v === 't' ? S.id : home(id)); if (my === tok) openSheet(html); } catch (x) { FC.toast('Could not load that entry'); } return; }
  if (e.target.closest('[data-unselect]')) { const k = S.sel; select(''); const n = $('.st-n[data-k="' + k + '"]', stage); if (n && FC.input === 'kbd') n.focus(); }
  else if (e.target.closest('[data-retry]')) render(false);
  else if (e.target.closest('[data-copy]')) FC.copy(location.origin + url(S));
  else if (e.target.closest('[data-csv]')) exportCsv();
});
panel.addEventListener('change', e => {
  if (!e.target.closest('.bank')) return; const id = e.target.id;
  const cb = !$('#cbon').checked ? null : { p: $('#cbp') ? $('#cbp').value : '', c: $('#cbc') ? $('#cbc').value : '' };
  go(S, cb, true).then(() => { const f = $('#' + id); if (f) f.focus({ preventScroll: true }); });
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const q = $('#q'); if (q) { e.preventDefault(); q.focus(); q.select(); } else go({ v: 'all' }).then(() => $('#q').focus()); }
  if (e.key === 'Escape' && S.sel && !sheet.open && document.activeElement !== $('#q')) { const k = S.sel; select(''); const n = $('.st-n[data-k="' + k + '"]', stage); if (n) n.focus({ preventScroll: true }); }
});

/* ---------- the box: entries by name while typing, a trace on Enter ---------- */
function wireBox() {
  const q = $('#q'), ul = $('#qlist'); if (!q) return; let res = [], at = -1;
  const shut = () => { ul.hidden = true; at = -1; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
  const paint = () => {
    const r = FC.lookup(X, q.value, 8); res = r.list;
    if (!q.value.trim() || !res.length) { shut(); return; }
    ul.innerHTML = res.map((x, n) => '<li role="option" id="qo' + n + '" data-n="' + n + '" aria-selected="' + (n === at) + '"><span class="rn" dir="auto">' + esc(x.r.n) + '</span><span class="meta"><span class="k-' + x.k + '">' + { t: 'Typology', i: 'Red flag', c: 'Control' }[x.k] + '</span><span>' + esc(x.r.id) + '</span></span>' + (x.why ? '<span class="why">' + x.why + '</span>' : '') + '</li>').join('') +
      '<li role="presentation" class="more">' + (r.more ? FC.num(r.more) + ' more. ' : '') + 'Press Enter to trace these words.</li>';
    ul.hidden = false; q.setAttribute('aria-expanded', 'true'); if (at >= 0) q.setAttribute('aria-activedescendant', 'qo' + at); else q.removeAttribute('aria-activedescendant');
  };
  const choose = x => { shut(); q.blur(); go({ v: x.k, id: x.r.id }); };
  q.addEventListener('focus', () => { FC.loadText().then(() => { if (document.activeElement === q && q.value.trim() && !ul.hidden) paint(); }); FC.getJSON('/data/trace.json').catch(() => {}); }, { once: true });
  q.addEventListener('input', () => { at = -1; paint(); });
  q.addEventListener('keydown', e => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !ul.hidden) { e.preventDefault(); at = e.key === 'ArrowDown' ? (at + 1) % res.length : (at < 1 ? res.length : at) - 1; paint(); $('#qo' + at).scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Escape') { if (!ul.hidden) { e.preventDefault(); shut(); } }
  });
  q.addEventListener('blur', () => setTimeout(shut, 120));
  ul.addEventListener('mousedown', e => e.preventDefault());
  ul.addEventListener('click', e => { const li = e.target.closest('[data-n]'); if (li) choose(res[+li.dataset.n]); });
  $('#ask').addEventListener('submit', e => {
    e.preventDefault(); const text = q.value.trim(); if (!text) { q.focus(); return; }
    if (at >= 0) { choose(res[at]); return; }
    const r = FC.lookup(X, text, 1); if (r.exact) { choose(r.exact); return; }
    shut(); q.blur(); go({ v: 'q', q: clip(text) });
  });
}

/* ---------- the list of every typology ---------- */
const nameBox = $('#tq');
function filterIndex() {
  const index = $('#index'); if (!index) return;
  const q = (nameBox ? nameBox.value : '').trim().toLowerCase(); let n = 0;
  $$('[data-dom]', index).forEach(g => { let m = 0; $$('a', g).forEach(a => { const t = TM[a.dataset.t], ok = cbHit(t) && (!q || (t.n + ' ' + t.id + ' ' + lab.dom[t.d]).toLowerCase().includes(q)); a.parentNode.hidden = !ok; if (ok) m++; a.setAttribute('href', url({ v: 't', id: t.id })); }); g.hidden = !m; $('.n', g).textContent = m; n += m; if (q) g.open = true; });
  $('#tqn').textContent = n ? cnt(n, 'typology') + (q ? ' matching' : '') + (CB ? ' in the consumer bank view' : '') : 'No typologies match.';
}
if (nameBox) nameBox.addEventListener('input', filterIndex);
if (phone.matches) $$('#index details').forEach(d => { d.open = false; });   // 124 rows is a long way to scroll with a thumb

/* ---------- export ---------- */
function exportCsv() {
  const st = 'draft - AI-drafted, unreviewed', own = {}; if (S.v === 't') cur.ind.forEach(i => { own[i.id] = i; });
  const rows = [['typology_id', 'typology', 'domain', 'indicator_id', 'indicator', 'signal_strength (indicative, not a risk score)', 'control_id', 'control', 'control_type', 'status']];
  paths.forEach(({ t, i, c }) => rows.push([t, TM[t].n, lab.dom[TM[t].d] || TM[t].d, i, (own[i] || IM[i]).n, (own[i] || IM[i]).s, c, CM[c].n, CM[c].t, st]));
  FC.download('catalogue-' + (S.v === 'q' ? 'words' : S.v === 'dom' ? slug(S.id) : S.id || 'all') + '.csv', FC.csv(rows)); FC.toast('CSV downloaded');
}

[phone, side].forEach(m => m.addEventListener('change', () => { const typed = $('#q') ? $('#q').value : ''; render(false).then(() => { if (typed && $('#q')) $('#q').value = typed; }); }));
const first = parse(location.hash); CB = first.cb; S = first.s;
const y0 = history.state && history.state.y;
await render(false);
document.documentElement.removeAttribute('data-deep'); arriving = false;
if (y0 != null) scrollTo(0, y0);
else if (location.pathname === '/' && location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
window.FC_READY = true;
})();
