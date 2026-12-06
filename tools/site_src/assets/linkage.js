/* Linkage view: hub-and-spoke diagram. Typology card in the centre, indicators left, controls right.
   Reverse mode: an indicator or control in the centre, the typologies it appears in on the left. */
(async function () {
'use strict';
const { $, $$, esc, MARK, KIND, sig, kindOf } = FC;
let X;
try { X = await FC.loadIndex(); } catch (e) { FC.fail(); return; }
const { TM, IM, CM } = X;
const lab = X.labels;
const view = $('#view'), strip = $('#strip'), q = $('#q'), qlist = $('#qlist');
const drawer = $('#drawer'), dbody = $('#dbody'), scrim = $('#scrim');
const DEFAULT = 'ML-MULE', LIM = 8;
/* a column folds to LIM items only when it would hide at least three; "Show all 9" never hides a single item */
const folds = n => n > LIM + 2;
const SEVR = { high: 0, medium: 1, low: 2 };
const flat = () => window.matchMedia('(max-width:1000px)').matches;
const modal = () => window.matchMedia('(max-width:1099px)').matches;
const pl = n => n + ' typolog' + (n === 1 ? 'y' : 'ies');

/* ---------- state + hash ---------- */
let S = { mode: 't', id: DEFAULT, sel: null, want: '', from: '' };   // mode: t (typology) | i | c (reverse); from: the typology a reverse view was reached from
let CB = { on: false, p: '', c: '' };                        // consumer bank view
let dom = '';                                                // '' = follow the open typology, 'all', or a domain id
let cur = null, M = null, tok = 0, ex = { l: false, r: false };

function parseHash() {
  const o = { id: '', sel: '', cb: null, from: '' };
  decodeURIComponent(location.hash.slice(1)).split('&').forEach((p, n) => {
    const [k, v] = p.split('=');
    if (v === undefined) { if (n === 0 && k) o.id = k; } else if (k === 't') o.id = v; else if (k === 'sel') o.sel = v; else if (k === 'from') o.from = v;
    else if (k === 'cb') { const [a, b] = v.split('~'); o.cb = { p: a || '', c: b || '' }; }
  });
  return o;
}
function applyHash() {
  const h = parseHash();
  if (h.cb) CB = { on: true, p: lab.cp[h.cb.p] ? h.cb.p : '', c: lab.cc[h.cb.c] ? h.cb.c : '' };
  const k = kindOf(h.id);
  if (k === 't' && TM[h.id]) S = { mode: 't', id: h.id, sel: null, want: h.sel };
  else if (k === 'i' && IM[h.id]) S = { mode: 'i', id: h.id, sel: null, want: '', from: TM[h.from] ? h.from : '' };
  else if (k === 'c' && CM[h.id]) S = { mode: 'c', id: h.id, sel: null, want: '', from: TM[h.from] ? h.from : '' };
  else if (h.cb) { const l = stripList(); S = { mode: 't', id: (l[0] || TM[DEFAULT]).id, sel: null, want: '' }; }
  else return false;
  return true;
}
const hashFor = s => '#' + s.id + (s.mode === 't' && s.sel ? '&sel=' + s.sel.id : '') + (s.mode !== 't' && s.from ? '&from=' + s.from : '') + (CB.on ? '&cb=' + CB.p + '~' + CB.c : '');
function writeHash(push) {
  const h = hashFor(S);
  if (location.hash === h) return;
  history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + h);
}
/* a reverse view remembers the typology it was reached from, so it can offer a way back (kept across reverse-to-reverse hops) */
function go(mode, id, sel, push) {
  const from = mode === 't' ? '' : S.mode === 't' ? S.id : S.from || '';
  S = { mode, id, sel: null, want: sel || '', from }; writeHash(push !== false); render();
}

/* ---------- consumer bank filter + tab strip ---------- */
const cbMatch = t => t.x || (t.cn.r && (!CB.p || t.cn.p.includes(CB.p)) && (!CB.c || t.cn.c.includes(CB.c)));
function stripList() {
  const cur = S.mode === 't' && TM[S.id] ? TM[S.id].d : X.domains[0];
  const d = dom === 'all' ? '' : (dom || (CB.on ? '' : cur));
  return X.T.filter(t => (!CB.on || cbMatch(t)) && (!d || t.d === d));
}
function paintControls() {
  const opts = [['all', 'All domains']].concat(X.domains.map(d => [d, lab.dom[d]]));
  $('#dom').innerHTML = opts.map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join('');
  $('#dom').value = dom || (CB.on ? 'all' : (S.mode === 't' ? TM[S.id].d : 'all'));
  $('#cbon').checked = CB.on; $('#cbrow').hidden = !CB.on;
  const po = '<option value="">Any product</option>' + Object.keys(lab.cp).map(k => '<option value="' + k + '">' + esc(lab.cp[k]) + '</option>').join('');
  const co = '<option value="">Any channel</option>' + Object.keys(lab.cc).map(k => '<option value="' + k + '">' + esc(lab.cc[k]) + '</option>').join('');
  if ($('#cbp').options.length === 0) { $('#cbp').innerHTML = po; $('#cbc').innerHTML = co; }
  $('#cbp').value = CB.p; $('#cbc').value = CB.c;
  if (CB.on) {
    const spec = X.T.filter(t => !t.x && t.cn.r && (!CB.p || t.cn.p.includes(CB.p)) && (!CB.c || t.cn.c.includes(CB.c))).length, all = X.T.filter(t => t.x).length;
    const what = (CB.p ? lab.cp[CB.p] : 'any product') + ' via ' + (CB.c ? lab.cc[CB.c] : 'any channel');
    $('#cbnote').textContent = spec + ' typolog' + (spec === 1 ? 'y' : 'ies') + ' relevant to ' + what + ', plus ' + all + ' that apply across all products. Tags are AI-inferred, not any institution\'s assessed exposure.';
  }
  const filters = $('#filters');
  if (filters && CB.on) filters.open = true;
}
function paintStrip() {
  const l = stripList();
  swrap.hidden = S.mode !== 't';
  const meta = $('#stripmeta');
  if (meta) { meta.hidden = !l.length; meta.textContent = l.length ? (l.length + ' typolog' + (l.length === 1 ? 'y' : 'ies')) : ''; }
  if (!l.length) { strip.innerHTML = '<span class="none">No typologies match this filter.</span>'; edges(); return; }
  const on = S.mode === 't' ? S.id : '';
  strip.innerHTML = l.map(t => '<button type="button" data-t="' + t.id + '" aria-pressed="' + (t.id === on) + '" tabindex="' + (t.id === on ? 0 : -1) + '">' + esc(t.n) + '</button>').join('');
  if (!l.some(t => t.id === on)) { const f = $('button', strip); if (f) f.tabIndex = 0; }
  const b = $('button[aria-pressed="true"]', strip);
  if (b) strip.scrollLeft = Math.max(0, b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2);
  edges();
}
/* the strip scrolls sideways with a hidden scrollbar: edge fades and prev/next buttons show that more tabs exist */
const swrap = $('#stripwrap'), sprev = $('#sprev'), snext = $('#snext');
function edges() {
  const max = strip.scrollWidth - strip.clientWidth, x = Math.abs(strip.scrollLeft);
  const l = max > 1 && x > 1, r = max > 1 && x < max - 1;
  swrap.classList.toggle('ovf', max > 1); swrap.classList.toggle('fl', l); swrap.classList.toggle('fr', r);
  // a button that cannot scroll further leaves the tab order (it keeps focus if it already has it)
  [[sprev, l], [snext, r]].forEach(([b, on]) => { b.setAttribute('aria-disabled', String(!on)); b.tabIndex = on ? 0 : -1; });
}
function pageStrip(dir) {
  if ((dir < 0 ? sprev : snext).getAttribute('aria-disabled') === 'true') return;
  const calm = !FC.motionOK() || matchMedia('(prefers-reduced-motion: reduce)').matches;
  strip.scrollBy({ left: dir * Math.max(120, strip.clientWidth * 0.75), behavior: calm ? 'auto' : 'smooth' });
}
const filtersEl = $('#filters');
if (filtersEl) filtersEl.addEventListener('toggle', () => {
  if (!filtersEl.open) return;
  const b = $('button[aria-pressed="true"]', strip);
  if (b) strip.scrollLeft = Math.max(0, b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2);
  edges();
});
sprev.addEventListener('click', () => pageStrip(-1));
snext.addEventListener('click', () => pageStrip(1));
strip.addEventListener('scroll', edges, { passive: true });
new ResizeObserver(edges).observe(strip);
strip.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) go('t', b.dataset.t, '', true); });
strip.addEventListener('keydown', e => {
  const bs = $$('button', strip), at = bs.indexOf(document.activeElement); if (at < 0) return;
  const to = e.key === 'ArrowRight' ? bs[at + 1] : e.key === 'ArrowLeft' ? bs[at - 1] : e.key === 'Home' ? bs[0] : e.key === 'End' ? bs[bs.length - 1] : null;
  if (to) { e.preventDefault(); bs.forEach(b => b.tabIndex = -1); to.tabIndex = 0; to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});
$('#dom').addEventListener('change', e => { dom = e.target.value; paintControls(); paintStrip(); const l = stripList(); if (S.mode === 't' && l.length && !l.some(t => t.id === S.id)) go('t', l[0].id); });
$('#cbon').addEventListener('change', e => { CB.on = e.target.checked; dom = CB.on ? 'all' : ''; afterFilter(); });
$('#cbp').addEventListener('change', e => { CB.p = e.target.value; afterFilter(); });
$('#cbc').addEventListener('change', e => { CB.c = e.target.value; afterFilter(); });
function afterFilter() {
  paintControls(); paintStrip();
  const l = stripList();
  if (S.mode === 't' && l.length && !l.some(t => t.id === S.id)) go('t', l[0].id); else writeHash(false);
}

/* ---------- search ---------- */
/* Names and ids are searchable straight away (from index.json). The first focus or keystroke lazily fetches
   /data/search.json, which adds descriptions (and key terms for typologies) to the same corpus. */
const STEM_KEEP = /(ss|us|is)$/;
const stem = w => {
  w = w.toLowerCase();
  if (w.length < 4) return w;
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(sses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (/ing$/.test(w) && w.length > 5) return w.slice(0, -3);
  if (/ed$/.test(w) && w.length > 4) return w.slice(0, -2);
  if (/s$/.test(w) && !STEM_KEEP.test(w)) return w.slice(0, -1);
  return w;
};
const wordsOf = t => (t.toLowerCase().match(/[a-z0-9]+/g) || []);
const stems = t => wordsOf(t).map(stem);
const CORPUS = [];   // { k, r, id, name, nameL, nameS (stems), hay (name+domain stems Set), text, textS (stems string), textSet }
const byId = {};
function addDoc(k, r) {
  const hayT = r.n + (k === 't' ? ' ' + (lab.dom[r.d] || '') : '');
  const d = { k, r, id: r.id, idL: r.id.toLowerCase(), name: r.n, nameL: r.n.toLowerCase(), hay: new Set(stems(hayT)), hayL: hayT.toLowerCase(), text: '', textS: '', textSet: new Set() };
  CORPUS.push(d); byId[r.id] = d;
}
X.T.forEach(r => addDoc('t', r)); X.I.forEach(r => addDoc('i', r)); X.C.forEach(r => addDoc('c', r));
let loadedText = false, loadingText = null;
function loadSearch() {
  if (loadingText) return loadingText;
  loadingText = FC.getJSON('/data/search.json').then(d => {
    ['T', 'I', 'C'].forEach(g => d[g].forEach(row => {
      const o = byId[row[0]]; if (!o) return;
      o.text = row[2] + (row[3] ? ' ' + row[3] : '');
      const st = stems(o.text); o.textSet = new Set(st); o.textS = ' ' + st.join(' ') + ' ';
    }));
    loadedText = true;
    if (document.activeElement === q && q.value.trim()) runSearch();
  }).catch(() => { loadingText = null; });
  return loadingText;
}
/* tiers: exact id > id prefix > name starts-with > name contains > all words in name > description or context */
function scoreDoc(d, text, toks, ts) {
  const ql = text.toLowerCase();
  if (d.idL === ql) return 1000;
  if (ql.length >= 3 && /\d|-/.test(ql) && d.idL.startsWith(ql)) return 900;
  if (d.nameL.startsWith(ql)) return 800;
  if (d.nameL.includes(ql)) return 700;
  const inName = toks.every((t, n) => d.hayL.includes(t) || d.hay.has(ts[n]));
  if (inName) return 600 + (toks.every(t => d.nameL.split(/\W+/).some(w => w.startsWith(t))) ? 20 : 0);
  if (loadedText) {
    const mixed = toks.every((t, n) => d.hayL.includes(t) || d.hay.has(ts[n]) || d.textSet.has(ts[n]));
    const ph = ' ' + ts.join(' ') + ' ', pc = Math.min(3, d.textS.split(ph).length - 1);
    if (mixed) return 300 + (pc ? 50 + pc * 5 : 0) + (d.hay.size && toks.some((t, n) => d.hay.has(ts[n])) ? 20 : 0);
  }
  return 0;
}
function snippet(d, toks, ts) {
  const t = d.text; if (!t) return '';
  const re = /[A-Za-z0-9]+/g; let m; const hits = [];
  while ((m = re.exec(t))) { const sm = stem(m[0]); if (ts.includes(sm)) hits.push([m.index, m.index + m[0].length, sm]); }
  if (!hits.length) return '';
  // start at the first hit whose following 100 characters cover the most distinct query words
  let at = hits[0][0], best = 0;
  hits.forEach(h => { const n = new Set(hits.filter(x => x[0] >= h[0] && x[0] < h[0] + 100).map(x => x[2])).size; if (n > best) { best = n; at = h[0]; } });
  const from = Math.max(0, at - 36), to = Math.min(t.length, from + 110);
  let out = '', pos = from;
  hits.filter(h => h[0] >= from && h[1] <= to).forEach(h => { out += esc(t.slice(pos, h[0])) + '<mark>' + esc(t.slice(h[0], h[1])) + '</mark>'; pos = h[1]; });
  out += esc(t.slice(pos, to));
  return (from > 0 ? '...' : '') + out + (to < t.length ? '...' : '');
}
const MAXR = 12;
function search(text) {
  text = text.trim().replace(/\s+/g, ' ');
  const toks = text.toLowerCase().split(' ').filter(Boolean);
  if (!toks.length) return { list: [], more: 0 };
  const ts = toks.map(stem);
  const hits = [];
  CORPUS.forEach(d => { const s = scoreDoc(d, text, toks, ts); if (s) hits.push({ k: d.k, r: d.r, s, d }); });
  hits.sort((a, b) => b.s - a.s || (b.r.u || 0) - (a.r.u || 0) || a.d.name.localeCompare(b.d.name));
  // fill 12 slots by score, at most 6 per kind first so one kind does not crowd the others out
  const pick = [], per = { t: 0, i: 0, c: 0 };
  hits.forEach(h => { if (pick.length < MAXR && per[h.k] < 6) { pick.push(h); per[h.k]++; } });
  hits.forEach(h => { if (pick.length < MAXR && !pick.includes(h)) pick.push(h); });
  // one list in score order, so the best match is first and pre-selected; each row carries its kind
  const list = hits.filter(h => pick.includes(h));
  list.forEach(h => { h.desc = h.s < 600 ? snippet(h.d, toks, ts) : ''; });
  return { list, more: hits.length - list.length };
}
let results = [], active = -1, more = 0;
function runSearch() { const r = search(q.value); results = r.list; more = r.more; active = results.length ? 0 : -1; paintResults(); }
function paintResults() {
  if (!results.length) {
    qlist.hidden = !q.value.trim(); qlist.innerHTML = q.value.trim() ? '<li role="presentation" class="meta">' + (loadingText && !loadedText ? 'Searching descriptions...' : 'No match. Try fewer words.') + '</li>' : '';
    q.setAttribute('aria-expanded', String(!qlist.hidden)); q.removeAttribute('aria-activedescendant'); return;
  }
  let html = '';
  results.forEach((x, n) => {
    const where = x.k === 't' ? esc(lab.dom[x.r.d] || '') : 'in ' + pl(x.r.u);
    const why = x.s < 600 ? '<span class="why">' + (x.desc ? 'Matches ' + (x.k === 't' ? 'description or context' : 'description') + ': ' + x.desc : 'Matches description') + '</span>' : '';
    html += '<li role="option" id="qo' + n + '" data-n="' + n + '" class="c-' + x.k + '" aria-selected="' + (n === active) + '" aria-label="' + esc(KIND[x.k] + ': ' + x.r.n + (x.s < 600 ? ', matches description' : '')) + '">' + MARK[x.k] + '<span class="rt"><span class="rn">' + esc(x.r.n) + '</span>' + why + '</span><span class="meta" aria-hidden="true"><span class="kind">' + KIND[x.k] + '</span><span class="where">' + where + '</span></span></li>';
  });
  if (more > 0) html += '<li role="presentation" class="meta more">' + more + ' more. Add a word to narrow the search.</li>';
  qlist.innerHTML = html; qlist.hidden = false; q.setAttribute('aria-expanded', 'true');
  if (active >= 0) q.setAttribute('aria-activedescendant', 'qo' + active); else q.removeAttribute('aria-activedescendant');
}
function closeResults() { qlist.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); active = -1; }
function choose(n) { const x = results[n]; if (!x) return; q.value = ''; results = []; closeResults(); dom = ''; go(x.k, x.r.id); }
q.addEventListener('input', () => { loadSearch(); runSearch(); });
q.addEventListener('focus', loadSearch, { once: true });
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); active = (active + 1) % results.length; paintResults(); $('#qo' + active).scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); active = (active - 1 + results.length) % results.length; paintResults(); $('#qo' + active).scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(active); }
  else if (e.key === 'Escape') { if (!qlist.hidden) { e.preventDefault(); closeResults(); } else q.value = ''; }
});
qlist.addEventListener('mousedown', e => e.preventDefault());
qlist.addEventListener('click', e => { const li = e.target.closest('[data-n]'); if (li) choose(+li.dataset.n); });
let blurT = 0;
q.addEventListener('blur', () => { blurT = setTimeout(closeResults, 120); });
q.addEventListener('focus', () => clearTimeout(blurT));
q.addEventListener('input', () => clearTimeout(blurT));
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); q.select(); }
});

/* ---------- drawer ---------- */
let returnTo = null, drawerOpen = false;
/* On wide screens the open drawer narrows the diagram (CSS pads #sheetwrap), which can rewrap names above the
   clicked node. Keep that node where it was under the pointer: measure it, change the layout, scroll back the difference. */
function keepPlace(el, change) {
  const y0 = el && document.contains(el) && !modal() ? el.getBoundingClientRect().top : null;
  change();
  if (y0 === null) return;
  const dy = el.getBoundingClientRect().top - y0;
  if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: 'instant' });
}
function openDrawer(kind, html, opts) {
  opts = opts || {};
  $('#dkind').textContent = kind; dbody.innerHTML = html;
  drawer.classList.remove('c-t', 'c-i', 'c-c');
  drawer.classList.add(kind === 'Indicator' ? 'c-i' : kind === 'Control' ? 'c-c' : 'c-t');
  const ht = $('h2', dbody); if (ht) ht.id = 'dtitle';   // names the drawer body region: "<kind> <title>"
  drawer.removeAttribute('inert'); drawer.setAttribute('aria-hidden', 'false');
  keepPlace(opts.from, () => { drawer.classList.add('open'); document.body.classList.add('drawer-open'); });
  if (modal()) { drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); scrim.hidden = false; scrim.classList.add('open'); }
  else { drawer.removeAttribute('role'); drawer.removeAttribute('aria-modal'); }
  if (opts.from) returnTo = opts.from;
  if (opts.focus || modal()) dbody.focus({ preventScroll: true });
  drawerOpen = true;
  requestAnimationFrame(() => drawLines(false, true));
}
function closeDrawer(restore) {
  if (!drawerOpen) return false;
  drawerOpen = false;
  const at = S.sel && $('.node[data-id="' + S.sel.id + '"]', view) || (returnTo && view.contains(returnTo) ? returnTo : null);
  keepPlace(at, () => { drawer.classList.remove('open'); scrim.classList.remove('open'); document.body.classList.remove('drawer-open'); });
  drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true');
  setTimeout(() => { if (!drawerOpen) scrim.hidden = true; }, 240);
  if (restore !== false && returnTo && document.contains(returnTo)) returnTo.focus();
  requestAnimationFrame(() => drawLines(false, true));
  return true;
}
drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true;
$('#dclose').addEventListener('click', () => closeDrawer());
scrim.addEventListener('click', () => closeDrawer());
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !qlist.hidden || document.activeElement === q) return;
  if (closeDrawer()) { e.preventDefault(); return; }
  if (S.sel) { e.preventDefault(); select(null); }
});
drawer.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !modal()) return;
  const f = $$('button,a[href],summary', drawer).filter(x => x.offsetParent !== null);
  if (!f.length) return; const a = f[0], z = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === a || document.activeElement === dbody)) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});

function srcList(src) {
  if (!src.length) return '<p class="quiet">No sources listed.</p>';
  return '<ul class="src">' + src.map(s => '<li>' + (s.u ? '<a href="' + esc(s.u) + '" rel="noopener">' + esc(s.t) + '</a>' : esc(s.t)) + ' <span class="' + FC.tagCls(s.g) + '">' + esc(s.g) + '</span></li>').join('') + '</ul>' +
    '<p class="quiet">No human has confirmed any citation. <a href="/about#citations">What the tags mean</a></p>';
}
function alsoList(kind, id, excl) {
  const all = (kind === 'i' ? X.indTyps[id] : X.ctlTyps[id]) || [];
  const rest = all.filter(t => t !== excl).sort((a, b) => TM[a].n.localeCompare(TM[b].n));
  if (!rest.length) return '<h3>Reuse</h3><p class="quiet">Used only in this typology.</p>';
  const mkl = t => '<li>' + MARK.t + '<a href="#' + t + '&sel=' + id + '" data-go="t:' + t + ':' + id + '">' + esc(TM[t].n) + '</a></li>';
  return '<h3>Also used in ' + pl(rest.length) + '</h3><ul class="lst c-t">' + rest.slice(0, 6).map(mkl).join('') + '</ul>' +
    (rest.length > 6 ? '<details><summary>Show the other ' + (rest.length - 6) + '</summary><ul class="lst c-t">' + rest.slice(6).map(mkl).join('') + '</ul></details>' : '') +
    '<p class="xref"><a href="#' + id + '" data-go="' + kind + ':' + id + '">See all ' + pl(all.length) + ' for this ' + (kind === 'i' ? 'indicator' : 'control') + '</a></p>';
}
const chips = (arr, map) => '<div class="chips">' + arr.map(v => '<span class="chip">' + esc((map && map[v]) || v) + '</span>').join('') + '</div>';
const prov = '<p class="prov">AI-drafted and unreviewed.</p>';
function drawerTyp(d) {
  const cn = d.cn, g = ['ch', 'rl', 'sg', 'pr'].filter(s => d.e[s].length).map(s => '<p class="dimlabel">' + esc(lab.dim[s]) + '</p>' + chips(d.e[s], lab.tag[s])).join('');
  return '<h2>' + esc(d.n) + '</h2><p class="did">' + esc(d.id) + '</p>' + prov + '<p class="quiet">' + esc(lab.dom[d.d] || d.d) + '</p><p>' + esc(d.ds) + '</p>' +
    ((d.st.length || d.sc.length) ? '<h3>Stage and sectors</h3>' + chips(d.st.concat(d.sc), lab.sec) : '') +
    '<h3>Sources</h3>' + srcList(d.src) +
    '<details><summary>Where it typically shows up <span class="illus">AI-inferred</span></summary>' +
    (cn.r ? (d.x ? '<p class="quiet">Consumer bank: applies across all products.</p>' : '<p class="quiet" style="margin:6px 0 2px">Consumer bank products</p>' + chips(cn.p, lab.cp) + '<p class="quiet" style="margin:6px 0 2px">Consumer bank channels</p>' + chips(cn.c, lab.cc)) : '<p class="quiet">Not flagged as consumer-bank relevant.</p>') + g +
    (d.rat ? '<p class="quiet" style="margin-top:8px">' + esc(d.rat) + '</p>' : '') + '<p class="quiet">Not any institution\'s assessed exposure.</p></details>';
}
function drawerInd(n) {
  const ctls = n.c.map(c => cur.ctl.find(x => x.id === c));
  return '<h2>' + esc(n.n) + '</h2><p class="did">' + n.id + '</p>' + prov + (n.cn ? '<p class="quiet">Catalogue name: ' + esc(n.cn) + '</p>' : '') +
    '<p>' + sig(n.s) + '</p><p class="quiet">Signal strength is indicative, not a risk score.</p>' +
    (n.cx ? '<h3>How it shows up in this typology</h3><p>' + esc(n.cx) + '</p>' : '') +
    '<h3>What it is</h3><p>' + esc(n.ds) + '</p>' + (n.fp ? '<h3>Possible false positives</h3><p>' + esc(n.fp) + '</p>' : '') +
    '<h3>Mitigated here by ' + ctls.length + ' control' + (ctls.length === 1 ? '' : 's') + '</h3><ul class="lst c-c">' + ctls.map(c => '<li>' + MARK.c + '<button type="button" class="linkbtn" data-pick="c:' + c.id + '">' + esc(c.n) + '</button></li>').join('') + '</ul>' +
    alsoList('i', n.id, cur.id);
}
function drawerCtl(c) {
  const inds = cur.ind.filter(i => i.c.includes(c.id));
  return '<h2>' + esc(c.n) + '</h2><p class="did">' + c.id + '</p>' + prov + '<p><span class="chip">' + esc(lab.ct[c.t] || c.t) + '</span> <span class="chip">' + esc(lab.im[c.im] || c.im) + '</span></p>' +
    '<h3>What it is</h3><p>' + esc(c.ds) + '</p>' +
    '<h3>Mitigates here: ' + inds.length + ' indicator' + (inds.length === 1 ? '' : 's') + '</h3><ul class="lst c-i">' + inds.map(i => '<li>' + MARK.i + '<button type="button" class="linkbtn" data-pick="i:' + i.id + '">' + esc(i.n) + '</button></li>').join('') + '</ul>' +
    alsoList('c', c.id, cur.id);
}
async function drawerCanon(kind, id, extra) {
  const r = await FC.getJSON('/data/' + kind + '/' + id + '.json'), n = (kind === 'i' ? X.indTyps[id] : X.ctlTyps[id]).length;
  const head = kind === 'i' ? '<h2>' + esc(r.n) + '</h2><p class="did">' + id + '</p>' + prov + '<p>' + sig(r.s) + '</p><p class="quiet">Signal strength is indicative, not a risk score.</p>' :
    '<h2>' + esc(r.n) + '</h2><p class="did">' + id + '</p>' + prov + '<p><span class="chip">' + esc(lab.ct[r.t] || r.t) + '</span> <span class="chip">' + esc(lab.im[r.im] || r.im) + '</span></p>';
  return head + '<h3>What it is</h3><p>' + esc(r.ds) + '</p>' + (kind === 'i' && r.fp ? '<h3>Possible false positives</h3><p>' + esc(r.fp) + '</p>' : '') +
    (kind === 'c' && r.aka.length ? '<h3>Also known as</h3><p>' + esc(r.aka.join('; ')) + '</p>' : '') +
    '<h3>Reuse</h3><p>Appears in ' + pl(n) + '. How it shows up differs by typology: open one to read its context.</p>' + (extra || '');
}
dbody.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); const [k, id, sel] = g.dataset.go.split(':'); go(k, id, sel); return; }
  const p = e.target.closest('[data-pick]');
  if (p) { const [k, id] = p.dataset.pick.split(':'); select({ k, id }, { open: true }); }
});

/* ---------- diagram model ---------- */
const LNODE = { t: 'c-t', i: 'c-i', c: 'c-c' };
function typSentence(s) { const m = s.match(/^.*?[.!?](\s|$)/); return m ? m[0].trim() : s; }
function buildModel() {
  if (S.mode === 't') {
    const d = cur, inds = d.ind.slice().sort((a, b) => (SEVR[a.s] - SEVR[b.s]) || a.n.localeCompare(b.n));
    const rank = {}; inds.forEach((i, n) => i.c.forEach(c => { if (rank[c] === undefined) rank[c] = n; }));
    const ctls = d.ctl.slice().sort((a, b) => rank[a.id] - rank[b.id] || a.n.localeCompare(b.n));
    return { L: { k: 'i', title: 'Indicators', sub: 'what you would observe', items: inds.map(i => ({ id: i.id, n: i.n, s: i.s, u: i.u, cn: canon(IM, i) })) },
      R: { k: 'c', title: 'Controls', sub: 'what mitigates', items: ctls.map(c => ({ id: c.id, n: c.n, t: c.t, u: c.u, cn: canon(CM, c) })) },
      edges: inds.flatMap(i => i.c.map(c => [i.id, c])),
      center: { k: 't', id: d.id, n: d.n, ds: typSentence(d.ds), meta: [d.ind.length + ' indicators', d.ctl.length + ' controls', d.src.length + ' sources'] } };
  }
  const id = S.id, ts = (S.mode === 'i' ? X.indTyps[id] : X.ctlTyps[id]).slice().sort((a, b) => X.domains.indexOf(TM[a].d) - X.domains.indexOf(TM[b].d) || TM[a].n.localeCompare(TM[b].n));
  const edges = [], seen = {};
  ts.forEach(t => {
    if (S.mode === 'i') X.L[t].find(r => r[0] === id)[1].forEach(c => { edges.push([t, c]); seen[c] = (seen[c] || 0) + 1; });
    else (X.ctlInds[id][t] || []).forEach(i => { edges.push([t, i]); seen[i] = (seen[i] || 0) + 1; });
  });
  const rk = S.mode === 'i' ? 'c' : 'i', rmap = rk === 'c' ? CM : IM;
  const ritems = Object.keys(seen).map(k => ({ id: k, n: rmap[k].n, s: rmap[k].s, t: rmap[k].t, u: rmap[k].u, here: seen[k] }))
    .sort((a, b) => b.here - a.here || a.n.localeCompare(b.n));
  const r = (S.mode === 'i' ? IM : CM)[id];
  return { L: { k: 't', title: 'Typologies', sub: S.mode === 'i' ? 'where it appears' : 'where it is used', items: ts.map(t => ({ id: t, n: TM[t].n, d: TM[t].d })) },
    R: { k: rk, title: rk === 'c' ? 'Controls' : 'Indicators', sub: rk === 'c' ? 'what mitigates it' : 'what it mitigates', items: ritems }, edges,
    center: { k: S.mode, id, n: r.n, ds: '', meta: [pl(ts.length)], s: r.s, t: r.t } };
}
/* a typology may word an indicator for its own context; the canonical name keeps one ID tied to one title */
function canon(map, x) { const c = map[x.id]; return c && c.n !== x.n ? c.n : ''; }
function nodeHtml(it, k, col, idx, fold) {
  const hid = fold && idx >= LIM && !ex[col];
  let sub = '<span class="id">' + it.id + '</span>';
  if (k === 't' && it.d) sub += '<span>' + esc(lab.dom[it.d] || '') + '</span>';
  return '<button type="button" class="node c-' + k + (fold && idx >= LIM ? ' extra' : '') + '" data-k="' + k + '" data-id="' + it.id + '" data-col="' + col + '" aria-pressed="false" tabindex="-1"' + (hid ? ' hidden' : '') + '><span class="nm">' + esc(it.n) + '</span><span class="sub">' + sub + '</span></button>';
}
function colHtml(c, col) {
  const n = c.items.length, fold = folds(n), shown = ex[col] || !fold ? n : LIM;
  return '<div class="col col-' + (col === 'l' ? 'i' : 'c') + ' c-' + c.k + '" role="group" aria-label="' + esc(c.title) + '"><h3>' + esc(c.title) + ' <span class="ct" data-ct="' + col + '">' + (shown < n ? shown + ' of ' + n : n) + '</span></h3><p class="colnote">' + esc(c.sub) + '</p><div class="nodes">' +
    c.items.map((it, k) => nodeHtml(it, c.k, col, k, fold)).join('') + '</div>' +
    (fold ? '<button type="button" class="more-btn" data-more="' + col + '" aria-expanded="' + !!ex[col] + '">' + (ex[col] ? 'Show fewer' : 'Show all ' + n) + '</button>' : '') + '</div>';
}
function centerHtml(c) {
  const kind = c.k === 't' ? 'Typology' : KIND[c.k];
  return '<div class="col col-t"><button type="button" class="typnode c-' + c.k + '" data-k="center" data-id="' + c.id + '" data-col="m" aria-pressed="false" tabindex="0"><span class="k">' + kind + '<span class="id">' + c.id + '</span></span><span class="nm">' + esc(c.n) + '</span>' +
    (c.ds ? '<p>' + esc(c.ds) + '</p>' : '') + '<span class="meta">' + (c.s ? sig(c.s) : '') + (c.t ? '<span>' + esc(lab.ct[c.t] || c.t) + '</span>' : '') + c.meta.map(m => '<span>' + esc(m) + '</span>').join('') + '</span></button></div>';
}
function renderDiagram(first) {
  M = buildModel();
  const foot = S.mode === 't' ? 'Connectors run from this typology to each indicator and each control. Select an indicator to trace the controls that mitigate it here, or a control to trace its indicators.' :
    S.mode === 'i' ? 'Connectors run from this indicator to every typology it appears in, and to the controls linked with it there. Select one to trace just those links.' :
      'Connectors run from this control to every typology that uses it, and to the indicators it mitigates there. Select one to trace just those links.';
  const back = S.mode !== 't' && S.from && TM[S.from] ? '<p class="backrow"><a class="backlink" href="#' + S.from + '&sel=' + S.id + '" data-back><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>Back to ' + esc(TM[S.from].n) + '</a></p>' : '';
  view.innerHTML = back + '<div class="sheet' + (S.mode === 't' ? '' : ' rev') + '"><p class="cap" id="cap" aria-live="polite"></p><div class="bflow" id="flow"><svg class="lines" id="lines" aria-hidden="true"></svg>' +
    colHtml(M.L, 'l') + centerHtml(M.center) + colHtml(M.R, 'r') + '</div>' +
    '<div class="sheet-foot"><p>' + foot + '</p><div class="acts"><button type="button" class="btn" id="bdet">Details</button><button type="button" class="btn" id="bcopy">Copy link</button><button type="button" class="btn" id="bcsv">Export CSV</button></div></div></div>';
  // DOM order for the phone stack comes from CSS order; desktop order is left, centre, right
  const fl = $('#flow', view); fl.insertBefore($('.col-t', fl), $('.col-c', fl));
  roving();
  H = null;
  paintSel(false);
  if (ro) ro.disconnect(); ro = new ResizeObserver(relayout); ro.observe(fl);
  drawLines(first, !first);
  // no base delay on any column: the new view starts appearing on the frame after the click
  if (first) { FC.enter($$('.typnode', view), 0); FC.enter($$('.col-i .node:not([hidden])', view), 0); FC.enter($$('.col-c .node:not([hidden])', view), 0); }
}

/* ---------- selection ---------- */
let H = null; // hover or keyboard focus, used only when nothing is selected
function relFor(sel) {
  if (!sel || !M || (sel.k !== M.L.k && sel.k !== M.R.k)) return null;
  const key = sel.k === M.L.k ? 0 : 1;
  const hit = M.edges.filter(e => e[key] === sel.id);
  if (!hit.length) return null;
  return { l: new Set(hit.map(e => e[0])), r: new Set(hit.map(e => e[1])) };
}
function relSets() { return relFor(S.sel); }
function focusSel() { return S.sel || H || null; }
function select(sel, o) {
  o = o || {};
  if (sel && S.sel && S.sel.id === sel.id && !o.open) sel = null;
  const ok = sel && M && ((sel.k === M.L.k && M.L.items.some(i => i.id === sel.id)) || (sel.k === M.R.k && M.R.items.some(i => i.id === sel.id)));
  S.sel = ok ? sel : null;
  writeHash(false);
  if (S.sel) { const rel = relSets(), side = S.sel.k === M.L.k ? 'r' : 'l'; if (rel) expandFor(side, rel[side]); }
  const el = S.sel && $('.node[data-id="' + S.sel.id + '"]', view);
  if (S.sel) {
    const isTyp = S.mode === 't';
    if (isTyp) { const n = S.sel.k === 'i' ? cur.ind.find(i => i.id === S.sel.id) : cur.ctl.find(c => c.id === S.sel.id); openDrawer(KIND[S.sel.k], S.sel.k === 'i' ? drawerInd(n) : drawerCtl(n), { from: el, focus: FC.input === 'kbd' && !o.noFocus }); }
    else drawerCanon(S.sel.k, S.sel.id, revExtra()).then(h => openDrawer(KIND[S.sel.k], h, { from: el, focus: FC.input === 'kbd' && !o.noFocus }));
  } else closeDrawer(false);
  paintSel(true);
}
function revExtra() {
  const rel = relSets(); if (!rel) return '';
  const ts = [...rel.l];
  return '<h3>Together in ' + pl(ts.length) + '</h3><ul class="lst c-t">' + ts.map(t => '<li>' + MARK.t + '<a href="#' + t + '&sel=' + S.sel.id + '" data-go="t:' + t + ':' + S.sel.id + '">' + esc(TM[t].n) + '</a></li>').join('') + '</ul>' +
    '<p class="xref"><a href="#' + S.sel.id + '" data-go="' + S.sel.k + ':' + S.sel.id + '">Make this the centre of the view</a></p>';
}
function expandFor(side, set) {
  const col = side, items = (col === 'l' ? M.L : M.R).items;
  const hiddenHit = folds(items.length) && [...set].some(id => items.findIndex(i => i.id === id) >= LIM);
  if (hiddenHit && !ex[col]) setExpanded(col, true);
}
function setExpanded(col, on) {
  ex[col] = on;
  const items = (col === 'l' ? M.L : M.R).items, fold = folds(items.length);
  $$('.node[data-col="' + col + '"]', view).forEach((n, k) => { n.hidden = fold && k >= LIM && !on; });
  const b = $('[data-more="' + col + '"]', view);
  if (b) { b.textContent = on ? 'Show fewer' : 'Show all ' + items.length; b.setAttribute('aria-expanded', String(on)); }
  const c = $('[data-ct="' + col + '"]', view); if (c) c.textContent = on || !fold ? items.length : LIM + ' of ' + items.length;
}
function paintSel(withLines) {
  const focus = focusSel(), rel = focus ? relFor(focus) : null;
  $$('.node', view).forEach(el => {
    const id = el.dataset.id, isSel = !!S.sel && S.sel.id === id;
    el.setAttribute('aria-pressed', String(isSel));
    const inRel = rel ? (el.dataset.col === 'l' ? rel.l : rel.r).has(id) : true;
    el.classList.toggle('dim', !!rel && !inRel);
    el.classList.toggle('hl', !!rel && inRel && !isSel);
  });
  const flow = $('#flow', view); if (flow) flow.classList.toggle('focus', !!rel);
  const cap = $('#cap');
  if (cap) {
    const who = S.sel || H;
    if (!who) cap.textContent = S.mode === 't' ? 'Connectors run from this typology to each indicator and each control. Select one to trace its links.' : 'Connectors run from this ' + (S.mode === 'i' ? 'indicator' : 'control') + ' to the items around it. Select one to trace its links.';
    else if (!rel) cap.textContent = '';
    else {
      const nm = ((who.k === M.L.k ? M.L : M.R).items.find(i => i.id === who.id) || {}).n;
      const n = who.k === M.L.k ? rel.r.size : rel.l.size, what = who.k === M.L.k ? M.R : M.L;
      const word = n === 1 ? what.title.toLowerCase().replace(/ies$/, 'y').replace(/s$/, '') : what.title.toLowerCase();
      cap.innerHTML = '<span><b>' + esc(nm) + '</b> links to <b>' + n + '</b> ' + word + ' here.</span>' + (S.sel ? ' <button type="button" class="linkbtn" data-clear>Clear</button>' : '');
    }
  }
  if (withLines) drawLines(false);
}

/* ---------- connectors: typology out to each indicator and each control ---------- */
const NS = 'http://www.w3.org/2000/svg', MAX_PKT = 8;
function flowOK() {
  if (document.documentElement.dataset.motion === 'off') return false;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function drawLines(animate, instant) {
  const svg = $('#lines', view); if (!svg || !M) return;
  const flow = $('#flow', view), card = $('.typnode', view); if (!flow || !card) return;
  const box = flow.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return;
  const isFlat = flat();
  const vis = n => n && !n.hidden && n.offsetParent !== null;
  const pt = (el, side) => {
    const r = el.getBoundingClientRect();
    const y = r.top + r.height / 2 - box.top;
    if (isFlat && side === 'card') return [Math.max(8, r.left + 18 - box.left), r.bottom - box.top];
    if (isFlat) return [Math.max(8, r.left + 8 - box.left), y];
    return [(side === 'r' ? r.right : r.left) - box.left, y];
  };
  const curve = (a, b) => {
    if (isFlat) {
      const dy = Math.max(24, (b[1] - a[1]) * 0.45);
      return 'M' + a[0] + ',' + a[1] + ' C' + a[0] + ',' + (a[1] + dy) + ' ' + b[0] + ',' + (b[1] - dy) + ' ' + b[0] + ',' + b[1];
    }
    const dx = (b[0] - a[0]) / 2;
    return 'M' + a[0] + ',' + a[1] + ' C' + (a[0] + dx) + ',' + a[1] + ' ' + (b[0] - dx) + ',' + b[1] + ' ' + b[0] + ',' + b[1];
  };
  const focus = focusSel(), rel = focus ? relFor(focus) : null, segs = [];
  const by = (col, id) => $('.node[data-col="' + col + '"][data-id="' + id + '"]', view);
  const pushSpoke = (node, id, sideSet, toLeft) => {
    if (!vis(node)) return;
    const on = !rel || sideSet.has(id);
    const a = pt(card, isFlat ? 'card' : (toLeft ? 'l' : 'r'));
    const b = pt(node, isFlat ? 'node' : (toLeft ? 'r' : 'l'));
    segs.push({ d: curve(a, b), strong: !!rel && on, dim: !!rel && !on });
  };
  M.L.items.forEach(it => pushSpoke(by('l', it.id), it.id, rel ? rel.l : new Set(), true));
  M.R.items.forEach(it => pushSpoke(by('r', it.id), it.id, rel ? rel.r : new Set(), false));
  if (flowOK()) {
    const pool = segs.filter(s => rel ? s.strong : !s.dim);
    const step = Math.max(1, Math.ceil(pool.length / MAX_PKT));
    let n = 0;
    pool.forEach((s, i) => { if (i % step === 0 && n < MAX_PKT) { s.pkt = true; n++; } });
  }
  svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
  svg.setAttribute('width', box.width);
  svg.setAttribute('height', box.height);
  const key = (focus ? focus.id : 'all') + '|' + S.id + S.mode + ex.l + ex.r + (isFlat ? 'f' : 'w') + segs.length;
  if (instant && svg.dataset.key === key) {
    $$('path', svg).forEach((p, i) => { if (segs[i]) p.setAttribute('d', segs[i].d); });
    $$('animateMotion', svg).forEach((m, i) => { const s = segs.filter(x => x.pkt)[i]; if (s) m.setAttribute('path', s.d); });
    return;
  }
  svg.dataset.key = key;
  svg.replaceChildren();
  const draw = animate && !instant && flowOK() && FC.input !== 'kbd';
  segs.forEach((s, i) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', s.d);
    p.setAttribute('class', 'ln' + (s.strong ? ' strong' : '') + (s.dim ? ' dim' : ''));
    svg.appendChild(p);
    if (draw) {
      let len = 0;
      try { len = p.getTotalLength(); } catch (e) { len = 0; }
      if (len > 1) {
        p.style.strokeDasharray = String(len);
        p.style.strokeDashoffset = String(len);
        p.style.transitionDelay = Math.min(i, 10) * 40 + 'ms';
        p.classList.add('draw');
      }
    }
    if (s.pkt) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', '2.4');
      c.setAttribute('class', 'pkt' + (s.strong ? ' strong' : ''));
      const m = document.createElementNS(NS, 'animateMotion');
      m.setAttribute('dur', '6.5s');
      m.setAttribute('repeatCount', 'indefinite');
      m.setAttribute('calcMode', 'linear');
      m.setAttribute('path', s.d);
      m.setAttribute('begin', (0.35 + (i % MAX_PKT) * 0.45) + 's');
      c.appendChild(m);
      svg.appendChild(c);
    }
  });
  if (draw) requestAnimationFrame(() => $$('path.draw', svg).forEach(p => { p.style.strokeDashoffset = '0'; }));
}
let ro = null, rq = 0;
function relayout() { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => drawLines(false, true)); }

/* ---------- render ---------- */
const SECT = { t: 'Typology', i: 'Indicator', c: 'Control' };
const setTitle = n => { document.title = n + ' | Linkage | FC Risk Indicators'; };
const nameOf = () => ({ t: TM, i: IM, c: CM })[S.mode][S.id].n;
async function render(first) {
  const my = ++tok; first = first !== false;
  setTitle(nameOf());   // synchronous: title follows the selection before any data loads
  closeDrawer(false); ex = { l: false, r: false };
  paintControls(); paintStrip();
  const st = $('#sectitle'); if (st) st.textContent = SECT[S.mode];
  if (S.mode === 't') {
    let d;
    try { d = await FC.getJSON('/data/t/' + S.id + '.json'); }
    catch (e) { if (my === tok) view.innerHTML = '<div class="notice failrow" role="alert"><p>Could not load this typology. Check your connection, then try again.</p><button type="button" class="btn" data-retry>Retry</button></div>'; return; }
    if (my !== tok) return;
    cur = d; setTitle(d.n);
  } else cur = null;
  renderDiagram(first);
  const want = S.want; S.want = '';
  if (want && M) {
    const k = kindOf(want);
    if (k !== 't' && ((k === M.L.k && M.L.items.some(i => i.id === want)) || (k === M.R.k && M.R.items.some(i => i.id === want)))) {
      S.sel = { k, id: want }; writeHash(false);   // the address names the selection it is showing
      const rel = relSets(), side = k === M.L.k ? 'r' : 'l'; if (rel) expandFor(side, rel[side]);
      paintSel(true);
      const el = $('.node[data-id="' + want + '"]', view); if (el && !flat()) el.scrollIntoView({ block: 'nearest' });
    }
  }
}
/* back to the bare address (the fresh-visit entry) restores the default typology */
function onNav() { if (applyHash()) render(); else if (location.hash.length < 2) { S = { mode: 't', id: DEFAULT, sel: null, want: '' }; render(); } }
window.addEventListener('hashchange', onNav);
window.addEventListener('popstate', onNav);

/* ---------- events ---------- */
function arm(node) {
  if (!node || node.dataset.k === 'center') { if (H) { H = null; if (!S.sel) paintSel(true); } return; }
  if (H && H.id === node.dataset.id) return;
  H = { k: node.dataset.k, id: node.dataset.id };
  if (!S.sel) paintSel(true);
}
view.addEventListener('pointerover', e => { const n = e.target.closest && e.target.closest('.node'); if (n && view.contains(n)) arm(n); });
view.addEventListener('pointerout', e => {
  const n = e.target.closest && e.target.closest('.node'); if (!n) return;
  if (e.relatedTarget && n.contains(e.relatedTarget)) return;
  if (H && H.id === n.dataset.id && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.node'))) { H = null; if (!S.sel) paintSel(true); }
});
view.addEventListener('focusin', e => { const n = e.target.closest && e.target.closest('.node'); if (n) arm(n); });
view.addEventListener('focusout', e => {
  const n = e.target.closest && e.target.closest('.node'); if (!n || (H && H.id !== n.dataset.id)) return;
  if (e.relatedTarget && e.relatedTarget.closest && view.contains(e.relatedTarget) && e.relatedTarget.closest('.node')) return;
  H = null; if (!S.sel) paintSel(true);
});
view.addEventListener('click', e => {
  if (e.target.closest('[data-retry]')) { render(); return; }
  if (e.target.closest('[data-back]')) { e.preventDefault(); go('t', S.from, S.id, true); return; }
  if (e.target.closest('[data-clear]')) { select(null); return; }
  const mb = e.target.closest('[data-more]');
  if (mb) { setExpanded(mb.dataset.more, !ex[mb.dataset.more]); drawLines(false, true); relayout(); return; }
  const n = e.target.closest('.typnode');
  if (n) {
    select(null);
    if (S.mode === 't') openDrawer('Typology', drawerTyp(cur), { from: n, focus: FC.input === 'kbd' });
    else drawerCanon(S.mode, S.id).then(h => openDrawer(KIND[S.mode], h, { from: n, focus: FC.input === 'kbd' }));
    return;
  }
  const nd = e.target.closest('.node');
  if (nd) {
    if (nd.dataset.k === 't') { go('t', nd.dataset.id, S.id, true); return; }  // reverse view: open that typology with this item selected
    select({ k: nd.dataset.k, id: nd.dataset.id });
    return;
  }
  const b = e.target.closest('#bdet, #bcopy, #bcsv'); if (!b) return;
  if (b.id === 'bdet') {
    if (S.mode === 't') openDrawer('Typology', drawerTyp(cur), { from: b, focus: true });
    else drawerCanon(S.mode, S.id).then(h => openDrawer(KIND[S.mode], h, { from: b, focus: true }));
  } else if (b.id === 'bcopy') FC.copy(location.origin + location.pathname + hashFor(S));
  else exportCsv();
});
function rowsFor() {
  const head = ['typology_id', 'typology', 'domain', 'indicator_id', 'indicator', 'signal_strength (indicative, not a risk score)', 'control_id', 'control', 'control_type', 'status'];
  const st = 'draft - AI-drafted, unreviewed', rows = [head];
  if (S.mode === 't') cur.ind.forEach(i => i.c.forEach(c => { const cn = cur.ctl.find(x => x.id === c); rows.push([cur.id, cur.n, lab.dom[cur.d] || cur.d, i.id, i.n, i.s, c, cn.n, cn.t, st]); }));
  else {
    const typs = S.mode === 'i' ? X.indTyps[S.id] : X.ctlTyps[S.id];
    X.T.filter(t => typs.includes(t.id)).forEach(t => X.L[t.id].forEach(([iid, cs]) => cs.forEach(c => {
      if ((S.mode === 'i' && iid === S.id) || (S.mode === 'c' && c === S.id)) rows.push([t.id, t.n, lab.dom[t.d] || t.d, iid, IM[iid].n, IM[iid].s, c, CM[c].n, CM[c].t, st]);
    })));
  }
  return rows;
}
function exportCsv() { FC.download('linkage-' + S.id + '.csv', FC.csv(rowsFor())); FC.toast('CSV downloaded'); }

/* ---------- keyboard: arrows move focus between nodes; Enter or Space selects ---------- */
function roving() {
  $$('.node', view).forEach(n => n.tabIndex = -1);
  [$('.col-i .node:not([hidden])', view), $('.typnode', view), $('.col-c .node:not([hidden])', view)].forEach(n => { if (n) n.tabIndex = 0; });
}
const colNodes = col => $$('.node[data-col="' + col + '"]', view).filter(n => !n.hidden);
view.addEventListener('keydown', e => {
  const n = e.target.closest && e.target.closest('.node, .typnode'); if (!n) return;
  const col = n.dataset.col;
  let target = null;
  if (flat()) {
    const all = $$('.typnode, .node', view).filter(x => !x.hidden && x.offsetParent !== null), at = all.indexOf(n);
    if (e.key === 'ArrowDown') target = all[at + 1]; else if (e.key === 'ArrowUp') target = all[at - 1];
  } else {
    const list = col === 'm' ? [n] : colNodes(col), at = list.indexOf(n), rel = relSets();
    if (e.key === 'ArrowDown') target = list[at + 1] || list[at]; else if (e.key === 'ArrowUp') target = list[at - 1] || list[at];
    else if (e.key === 'Home' && col !== 'm') target = list[0]; else if (e.key === 'End' && col !== 'm') target = list[list.length - 1];
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const to = col === 'm' ? (e.key === 'ArrowRight' ? 'r' : 'l') : col === 'l' ? (e.key === 'ArrowRight' ? 'm' : null) : (e.key === 'ArrowLeft' ? 'm' : null);
      if (to === 'm') target = $('.typnode', view);
      else if (to) { const l = colNodes(to); target = (rel && l.find(x => (to === 'l' ? rel.l : rel.r).has(x.dataset.id))) || l[0]; }
    }
  }
  if (target) { e.preventDefault(); $$('.node, .typnode', view).forEach(x => { if (x.dataset.col === target.dataset.col) x.tabIndex = -1; }); target.tabIndex = 0; target.focus(); }
});

/* ---------- boot ---------- */
/* a fresh visit to / opens the default typology without rewriting the address; deep links still restore their view */
if (!applyHash()) S = { mode: 't', id: DEFAULT, sel: null, want: '' };
render(true);
})();
