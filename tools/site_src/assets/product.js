/* Product mapper (consumer bank): product -> channels -> questions -> relevant typologies, plus a product x channel grid.
   Runs entirely in the browser; nothing is sent anywhere. Rules: questionnaire/README.md "Matching rules v2". */
(async function () {
'use strict';
const { $, $$, esc, MARK } = FC;
let X, Q;
try { [X, Q] = await Promise.all([FC.loadIndex(), FC.getJSON('/data/questionnaire.json')]); } catch (e) { FC.fail(); return; }
const root = $('#pm'), lab = X.labels;
const KEY = 'fc-product-v2';
const OPT = {}, QOF = {}, PROF = {};
Q.questions.forEach(q => q.o.forEach(o => { OPT[o.id] = o; QOF[o.id] = q; }));
Q.profiles.forEach(p => PROF[p.id] = p);
const QBY = {}; Q.questions.forEach(q => QBY[q.id] = q);
const Q01 = Q.questions.find(q => q.id === 'Q01'), Q02 = Q.questions.find(q => q.id === 'Q02');
const BASELINE_SEG = 'retail';   // true of every consumer product, so it does not count as a segment overlap
/* "1 control", "1,284 indicators": a grouped count and its noun */
const nOf = (n, w) => FC.num(n) + ' ' + w + (n === 1 ? '' : 's');
const typs = n => FC.num(n) + ' typolog' + (n === 1 ? 'y' : 'ies');

/* ---------- state ---------- */
const S = { a: new Set(), x: new Set(), i: new Set(), p: '', g: false };
let ui = { open: {}, det: {}, animate: true, grid: null };
const enc = () => {
  const p = new URLSearchParams();
  if (S.a.size) p.set('a', [...S.a].join(','));
  if (S.x.size) p.set('x', [...S.x].join(','));
  if (S.i.size) p.set('i', [...S.i].join(','));
  if (S.p) p.set('p', S.p);
  if (S.g) p.set('g', '1');
  if (S.g && ui.grid) p.set('gc', ui.grid.p + '~' + ui.grid.c);   // the selected grid cell is shareable too
  return p.toString();
};
function dec(str) {
  const p = new URLSearchParams(str), list = k => (p.get(k) || '').split(',').filter(Boolean);
  S.a = new Set(list('a').filter(id => OPT[id])); S.x = new Set(list('x').filter(id => X.TM[id])); S.i = new Set(list('i').filter(id => X.TM[id]));
  S.p = PROF[p.get('p')] ? p.get('p') : ''; S.g = p.get('g') === '1';
  if (S.p && !p.has('a')) S.a = new Set(PROF[S.p].a.filter(id => OPT[id]));
  const [gp, gcc] = (p.get('gc') || '').split('~');
  ui.grid = S.g && lab.cp[gp] && lab.cc[gcc] ? { p: gp, c: gcc } : null;
  return str.length > 0;
}
const hasAnswers = () => !!(S.a.size || S.x.size || S.i.size || S.p);
/* The address always follows the state. Local storage only takes real answers: switching to the grid or copying a link
   while saved answers are waiting does not wipe them. The first real answer replaces the saved assessment, with Undo. */
function save() {
  const s = enc();
  try { history.replaceState(null, '', location.pathname + (s ? '#' + s : '')); } catch (e) {}
  if (SAVED && !hasAnswers()) return;
  try { localStorage.setItem(KEY, s); } catch (e) {}
  if (SAVED) {
    const old = SAVED, a = document.activeElement;
    SAVED = ''; hideResume();
    FC.toast('Saved assessment replaced by your new answers.', { label: 'Undo', back: a, run: () => {
      dec(old); ui.open = {}; ui.animate = true; applyState(); save(); FC.toast('Saved assessment restored');
    } });
    /* answering by keyboard keeps focus on the answer rather than jumping to the toast */
    if (FC.input === 'kbd' && a && document.contains(a)) a.focus({ preventScroll: true });
  }
}
/* Reset and the example-profile picker are reversible: the state is snapshotted with enc() first and an Undo toast
   restores it with dec(). Nothing is offered when there was nothing to lose. */
const snapshot = () => (S.a.size || S.x.size || S.i.size || S.p) ? enc() : null;
function offerUndo(snap, msg, back) {
  if (snap === null) return;
  FC.toast(msg, { label: 'Undo', back, run: () => { dec(snap); ui.open = {}; applyState(); save(); FC.toast('Answers restored'); } });
}
/* Answers in the address restore immediately. Saved answers on this device are never applied on their own: a fresh visit
   starts blank and offers a "Resume" banner (see offerResume). */
let SAVED = '';
(function () {
  const h = location.hash.slice(1);
  if (h && dec(h)) return;
  try { SAVED = localStorage.getItem(KEY) || ''; } catch (e) {}
})();

/* ---------- derived: product, channels, visible questions, profile tags, matches ---------- */
function product() { const o = Q01.o.find(o => S.a.has(o.id)); return o ? { opt: o, id: o.m.pr[0] } : null; }
function channels() { return Q02.o.filter(o => S.a.has(o.id)).map(o => ({ opt: o, id: (o.m.ch || [])[0] })).filter(c => c.id); }
function visible(q, prod, chs) {
  if (q.id === 'Q01' || q.id === 'Q02') return false;
  if (!prod || !chs.length) return false;
  if (q.ap.length && !q.ap.includes(prod)) return false;
  if (q.ac.length && !q.ac.some(c => chs.includes(c))) return false;
  return true;
}
/* Answers to questions hidden by the current product or channels are kept (switching back restores them) but take no
   part in matching, progress or the export: everything below reads only the visible questions. */
const visQs = (prod, chs) => Q.questions.filter(q => visible(q, prod, chs));
function progress() {
  const p = product(), cs = channels().map(c => c.id);
  if (!p || !cs.length) return null;
  const vs = visQs(p.id, cs);
  return { done: vs.filter(q => q.o.some(o => S.a.has(o.id))).length, of: vs.length };
}
const progText = pg => pg ? pg.done + ' of ' + pg.of + ' questions answered' : '';
/* step 3 progress: the words, then a short meter of the same fraction (decorative, so hidden from assistive tech) */
const progHtml = pg => pg ? '<span id="qprogt">' + progText(pg) + '</span><span class="qbar" aria-hidden="true"><i></i></span>' : '';
const setProg = (qi, pg) => { if (qi && pg) qi.style.setProperty('--p', pg.of ? (pg.done / pg.of).toFixed(3) : 0); };
const baseSet = (p, c) => X.T.filter(t => !t.x && t.cn.r && t.cn.p.includes(p) && t.cn.c.includes(c));
function compute() {
  const prod = product(), chs = channels(), C = { prod, chs, matched: [], across: X.T.filter(t => t.x), tags: { rl: new Set(), sg: new Set() }, why: { rl: {}, sg: {} } };
  if (!prod || !chs.length) return C;
  const cids = chs.map(c => c.id);
  visQs(prod.id, cids).forEach(q => q.o.forEach(o => {
    if (!S.a.has(o.id)) return;
    ['rl', 'sg'].forEach(s => (o.m[s] || []).forEach(v => { C.tags[s].add(v); (C.why[s][v] = C.why[s][v] || []).push(o.id); }));
  }));
  X.T.forEach(t => {
    if (t.x || !t.cn.r || !t.cn.p.includes(prod.id)) return;
    const mc = t.cn.c.filter(c => cids.includes(c)); if (!mc.length) return;
    const rl = t.e.rl.filter(v => C.tags.rl.has(v)), sg = t.e.sg.filter(v => C.tags.sg.has(v) && v !== BASELINE_SEG);
    const tier = rl.length && sg.length ? 'strong' : (rl.length || sg.length) ? 'possible' : 'base';
    C.matched.push({ t, mc, rl, sg, tier });
  });
  const ord = { strong: 0, possible: 1, base: 2 };
  C.matched.sort((a, b) => ord[a.tier] - ord[b.tier] || (b.rl.length + b.sg.length) - (a.rl.length + a.sg.length) || a.t.n.localeCompare(b.t.n));
  return C;
}

/* ---------- questions panel ---------- */
const optHtml = (q, o, cls) => '<label class="opt' + (cls || '') + '"><input type="' + (q.ty === 'multi' ? 'checkbox' : 'radio') + '" name="' + q.id + '" value="' + o.id + '"' + (S.a.has(o.id) ? ' checked' : '') + '><span dir="auto">' + esc(o.l) + '</span></label>';
const stepH = (n, t) => '<h2><span class="stepn">' + n + '</span><span>' + esc(t) + '</span></h2>';
function stepsHtml() {
  const prod = product(), chs = channels(), cids = chs.map(c => c.id);
  let h = '<section class="qsec" id="step1">' + stepH(1, Q01.t) + '<p class="qh">' + esc(Q01.h) + '</p><div class="pcards" role="radiogroup" aria-label="Product">' + Q01.o.map(o => optHtml(Q01, o, ' pcard')).join('') + '</div></section>';
  h += '<section class="qsec">' + stepH(2, Q02.t) + '<p class="qh">' + esc(Q02.h) + '</p><div class="ccards">' + Q02.o.map(o => optHtml(Q02, o, ' pcard')).join('') + '</div></section>';
  h += '<section class="qsec" id="step3">' + stepH(3, 'Questions for this product');
  if (!prod || !chs.length) return h + '<p class="qh">Choose a product and at least one channel to see the questions that apply.</p></section>';
  const vis = visQs(prod.id, cids), bySec = {};
  vis.forEach(q => (bySec[q.s] = bySec[q.s] || []).push(q));
  h += '<p class="qh">' + nOf(vis.length, 'question') + ' appl' + (vis.length === 1 ? 'ies' : 'y') + ' to ' + esc(lab.cp[prod.id]) + ' via ' + esc(chs.map(c => lab.cc[c.id]).join(', ').toLowerCase()) + '. Skip any you are unsure about.</p>' +
    '<p class="qprog" id="qprog">' + progHtml(progress()) + '</p>';
  Q.sections.filter(s => bySec[s.id]).forEach(s => {
    h += '<h3 class="qsub">' + esc(s.t) + '</h3>' + bySec[s.id].map(q => '<fieldset class="q" data-q="' + q.id + '"><legend>' + esc(q.t) + ' <span class="qtype">' + (q.ty === 'multi' ? 'Select all that apply' : 'Select one') + '</span></legend>' +
      (q.h ? '<p class="qh">' + esc(q.h) + '</p>' : '') + q.o.map(o => optHtml(q, o)).join('') +
      (q.ty === 'single' ? '<button type="button" class="linkbtn clr" data-clr="' + q.id + '" data-focus="clr-' + q.id + '"' + (q.o.some(o => S.a.has(o.id)) ? '' : ' hidden') + '>Clear answer</button>' : '') + '</fieldset>').join('');
  });
  return h + '</section>';
}

/* ---------- results ---------- */
const lbl = (dim, v) => (lab.tag[dim] && lab.tag[dim][v]) || v;
/* the answers behind a card's rail and segment matches (product and channel are the same for every card, so they are not repeated) */
function reasons(r, C) {
  const ids = [];
  r.rl.forEach(v => C.why.rl[v].forEach(id => ids.push(id))); r.sg.forEach(v => C.why.sg[v].forEach(id => ids.push(id)));
  return [...new Set(ids)];
}
/* a card shows only what sets it apart: matched rails and segments, channels when it matches only some of yours,
   and the answers behind them folded into a closed <details> */
function chipsFor(r, C) {
  const row = (l, arr) => arr.length ? '<div class="dimrow"><span class="dl">' + l + '</span>' + arr.map(v => '<span class="chip match">' + esc(v) + '</span>').join('') + '</div>' : '';
  const n = r.rl.length + r.sg.length, ids = reasons(r, C), partial = C.chs.length > 1 && r.mc.length < C.chs.length;
  let h = (partial ? row('Only via', r.mc.map(c => lab.cc[c])) : '') + row('Payment rails', r.rl.map(v => lbl('rl', v))) + row('Customer segments', r.sg.map(v => lbl('sg', v)));
  if (ids.length) h += '<details class="ans" data-d="' + r.t.id + '"' + (ui.det[r.t.id] ? ' open' : '') + '><summary data-focus="det-' + r.t.id + '">' + n + ' matched tag' + (n === 1 ? '' : 's') + ' from ' + ids.length + ' answer' + (ids.length === 1 ? '' : 's') + '</summary>' +
    '<p>Because you answered ' + ids.map(id => '<q>' + esc(OPT[id].l) + '</q>').join(', ') + '</p></details>';
  return h;
}
/* Exclude/Include swaps its label to name the action; the card itself says when it is excluded, so there is no aria-pressed */
/* Card actions are quiet text buttons (38 bordered pairs were heavy). Exclude/Include swaps its label to name the action;
   the card itself says when it is excluded, so there is no aria-pressed. */
function card(t, inner, kind, hid) {
  const off = S.x.has(t.id), nm = '<span class="sr"> ' + esc(t.n) + '</span>';
  return '<article class="mcard' + (off ? ' off' : '') + '" data-t="' + t.id + '"' + (hid ? ' hidden' : '') + '><div class="top2"><h4>' + MARK.t + '<span class="nm" dir="auto">' + esc(t.n) + '</span></h4><div class="acts">' +
    '<a class="btn quiet sm" href="/browse#' + t.id + '" data-focus="open-' + t.id + '">Follow the flow' + nm + '</a>' +
    (kind === 'manual' ? '<button type="button" class="btn quiet sm sub" data-rm="' + t.id + '" data-focus="rm-' + t.id + '">Remove' + nm + '</button>' :
      kind === 'plain' ? '' : '<button type="button" class="btn quiet sm sub" data-tog="' + t.id + '" data-focus="tog-' + t.id + '">' + (off ? 'Include' : 'Exclude') + nm + '</button>') +
    '</div></div><p class="dom">' + (off ? '<b class="offtag">Excluded from export</b> ' : '') + esc(lab.dom[t.d] || '') + ' · ' + nOf(t.ni, 'indicator') + ' · ' + nOf(t.nc, 'control') + '</p>' + (inner ? '<div class="why">' + inner + '</div>' : '') + '</article>';
}
/* each tier shows its first FEW cards; the rest sit behind a "Show all N" button (state kept in ui.open) */
const FEW = 5;
const moreText = (all, n, title) => all ? 'Show fewer' : 'Show all ' + n + ' ' + title + ' typologies';
function group(key, title, blurb, items, C) {
  if (!items.length) return '';
  const all = !!ui.open[key], fold = items.length > FEW + 1, id = 'tier-' + key;
  /* the heading counts what goes into the pack, as the tally does; exclusions are named beside it so the two reconcile */
  const xn = items.filter(r => S.x.has(r.t.id)).length;
  return '<section class="tier" data-g="' + key + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + esc(title) + ' <span class="n">(' + (items.length - xn) + (xn ? ', plus ' + xn + ' excluded' : '') + ')</span></h3><p class="note">' + blurb + '</p>' +
    '<div class="rows" id="' + id + '">' + items.map((r, n) => card(r.t, chipsFor(r, C), '', fold && n >= FEW && !all)).join('') + '</div>' +
    (fold ? '<button type="button" class="more tmore" data-tmore="' + key + '" data-title="' + esc(title) + '" data-n="' + items.length + '" aria-controls="' + id + '" aria-expanded="' + all + '" data-focus="tmore-' + key + '">' + esc(moreText(all, items.length, title)) + '</button>' : '') + '</section>';
}
/* the tally counts what goes into the pack: excluded typologies leave their tier and are counted apart */
function tallyText(C) {
  if (!C.prod) return 'No product chosen';
  if (!C.chs.length) return 'No channel chosen';
  const n = k => C.matched.filter(r => r.tier === k && !S.x.has(r.t.id)).length;
  const xn = C.matched.filter(r => S.x.has(r.t.id)).length + C.across.filter(t => S.x.has(t.id)).length;
  return 'Strong ' + n('strong') + ' · Possible ' + n('possible') + ' · Base ' + n('base') + (xn ? ' · ' + xn + ' excluded' : '');
}
/* the pack line reconciles the tally with the export: ranked typologies plus cross-cutting plus added, less exclusions */
function packText(C) {
  const inc = included(C), k = t => inc.filter(o => o.tier === t).length;
  const fit = inc.length - k('across_all') - k('manual'), plus = [k('across_all') + ' cross-cutting'];
  if (k('manual')) plus.push(k('manual') + ' added by you');
  return inc.length + ' typolog' + (inc.length === 1 ? 'y goes' : 'ies go') + ' in the pack: these ' + fit + ', plus ' + plus.join(' and ') + '.';
}
/* the tally panel shows the same counts as figures: label first for screen readers, the number drawn above it */
function statsHtml(C) {
  if (!C.prod || !C.chs.length) return '<p class="tnone">' + esc(tallyText(C)) + '</p>';
  const n = k => C.matched.filter(r => r.tier === k && !S.x.has(r.t.id)).length;
  const xn = C.matched.filter(r => S.x.has(r.t.id)).length + C.across.filter(t => S.x.has(t.id)).length;
  const st = (l, v, cls) => '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + l + '</dt><dd>' + v + '</dd></div>';
  return '<dl class="tstats">' + st('Strong fit', n('strong')) + st('Possible fit', n('possible')) + st('Base fit', n('base')) + (xn ? st('Excluded', xn, 'sx') : '') + '</dl>';
}
/* tally parts wrap only between parts, never inside "Base 3" */
const tallyHtml = tally => tally.split(' · ').map(x => '<span>' + esc(x) + '</span>').join(' · ');
function renderResults() {
  const C = compute(), box = $('#results'), ok = !!(C.prod && C.chs.length), tally = tallyText(C), prog = progText(progress());
  /* one filled button per view: the export is filled only once it can run, so a blank page does not lead with a dead control */
  let h = '<h2>Relevant typologies</h2><button type="button" class="linkbtn backq" data-backq data-focus="backq">Back to questions</button>' +
    '<div class="tally"><div class="tl">' + statsHtml(C) + (prog ? '<p class="tsub">' + prog + '</p>' : '') + (ok ? '<p class="tsub" id="packsum">' + packText(C) + '</p>' : '') + '</div><div class="acts"><button type="button" class="btn' + (ok ? ' pri' : '') + '" id="pack" data-focus="pack"' + (ok ? ' aria-describedby="packsum"' : ' disabled aria-describedby="packhint"') + '>Export product pack (CSV)</button></div>' +
    (ok ? '' : '<p class="packhint" id="packhint">Choose a product and at least one channel to export a pack.</p>') + '</div>';
  const by = k => C.matched.filter(r => r.tier === k);
  /* a blank page offers one illustrative example, so the results can be seen working in one step */
  const TRY = Q.profiles[0];
  if (!C.prod) h += '<p class="note">Choose a product (step 1) to start.' + (TRY && !hasAnswers() ? '</p><p class="note try">Or see it working first: <button type="button" class="linkbtn" data-try="' + esc(TRY.id) + '" data-focus="try">Load the ' + esc(TRY.n.replace(/^Illustrative /i, 'illustrative ')) + '</button> (an example, not a real product; Reset clears it).' : '') + '</p>';
  else if (!C.chs.length) h += '<p class="note">Tick at least one channel (step 2).</p>';
  else {
    h += '<p class="fitnote">' + typs(C.matched.length) + (C.matched.length === 1 ? ' is' : ' are') + ' linked to ' + esc(lab.cp[C.prod.id]) + ' via ' + esc(C.chs.map(c => lab.cc[c.id]).join(', ').toLowerCase()) + '. Tiers show how specific the overlap with your answers is, not how risky anything is.</p>';
    h += group('strong', 'Strong fit', 'Product, channel, and both payment rails and customer segments overlap your answers.', by('strong'), C) +
      group('possible', 'Possible fit', 'Product and channel match, and either payment rails or customer segments overlap.', by('possible'), C) +
      group('base', 'Base fit', 'Linked to this product and channel only; no extra overlap with your answers.', by('base'), C);
  }
  const manual = [...S.i].map(id => X.TM[id]).filter(t => t && !C.matched.some(r => r.t.id === t.id) && !t.x);
  /* the heading stays a real heading outside the disclosure; the summary only names what opens */
  if (manual.length) h += '<section class="tier" aria-labelledby="tier-man-h"><h3 id="tier-man-h">Added by you <span class="n">(' + manual.length + ')</span></h3><details data-g="man" open><summary>List the ' + manual.length + ' typolog' + (manual.length === 1 ? 'y' : 'ies') + ' you added</summary><div class="rows">' + manual.map(t => card(t, '', 'manual')).join('') + '</div></details></section>';
  h += '<section class="tier" aria-labelledby="tier-across-h"><h3 id="tier-across-h">Applies across all products <span class="n">(' + C.across.length + ')</span></h3><p class="note">Cross-cutting typologies are not tied to one product or channel, so they are listed apart from the ranking.</p><details data-g="across"' + (ui.open.across ? ' open' : '') + '><summary>Show the ' + FC.num(C.across.length) + ' cross-cutting typolog' + (C.across.length === 1 ? 'y' : 'ies') + '</summary><div class="rows">' + C.across.map(t => card(t, '')).join('') + '</div></details></section>';
  const excl = [...S.x].map(id => X.TM[id]).filter(Boolean);
  if (excl.length) h += '<p class="note xnote">Excluded by you: ' + excl.length + '. Excluded cards are dimmed and left out of the export.</p>';
  const shown = new Set([...C.matched.map(r => r.t.id), ...C.across.map(t => t.id), ...manual.map(t => t.id)]);
  h += '<div class="addrow"><div class="field"><label for="addsel">Add a typology the overlap did not find</label><select id="addsel" data-focus="addsel"><option value="">Choose...</option>' +
    X.domains.map(d => { const ts = X.T.filter(t => t.d === d && !shown.has(t.id)); return ts.length ? '<optgroup label="' + esc(lab.dom[d]) + '">' + ts.map(t => '<option value="' + t.id + '">' + esc(t.n) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select></div></div>';
  h += '<p class="note packnote">The product pack lists the product, channels and your answers; every typology you have not excluded with its tier, matched tags and rationale; and for each its indicators and controls. Nothing is uploaded.</p>';
  const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null, st = box.scrollTop;
  box.innerHTML = h; box.scrollTop = st;
  if (active) { const el = $('[data-focus="' + active + '"]', box); if (el) el.focus({ preventScroll: true }); }
  if (ui.animate && C.matched.length) { ui.animate = false; FC.enter($$('.tier .mcard:not([hidden])', box).slice(0, 12), 0); }
  /* the one page live region announces the tally, not the whole results panel */
  const live = $('#pmlive'); if (live && live.textContent !== tally) live.textContent = tally;
  const dk = $('#docktally'); if (dk) dk.innerHTML = tallyHtml(tally);   // wraps only between parts
  const dq = $('#dockprog'); if (dq) dq.textContent = prog;
  const qp = $('#qprog'), pg = progress();
  if (qp) { const qt = $('#qprogt', qp), qi = $('.qbar i', qp); if (qt && qi && pg) { qt.textContent = prog; setProg(qi, pg); } else { qp.innerHTML = progHtml(pg); setProg($('.qbar i', qp), pg); } }
  $$('#steps .clr', root).forEach(b => { b.hidden = !QBY[b.dataset.clr].o.some(o => S.a.has(o.id)); });
  const dp = $('#dockpack'); if (dp) dp.disabled = !ok;
  dockOk = ok; dock(); fade();
  const inc = included(C);
  if (flowDraw && !S.g) {
    $('#pmsay').textContent = ok ? typs(inc.length) + ' in the pack for ' + lab.cp[C.prod.id] + ', by channel, fit and domain.' : C.prod ? 'Tick a channel below to see how each typology fits ' + lab.cp[C.prod.id] + '.' : 'Seven products, four channels. Pick a product here or in step 1.';
    $('#pmwidth').textContent = 'Width counts typologies linked in this draft' + (ok ? ', each one once.' : ', once for each product.') + ' It does not show risk.';
    flowDraw(C, inc);
  }
  window.FC_PM = { C, included: inc };
}
/* desktop: the results panel scrolls on its own, so its bottom edge fades while there is more below */
function fade() {
  const r = $('#results'); if (!r) return;
  r.classList.toggle('more-below', r.scrollHeight - r.scrollTop - r.clientHeight > 4);
}
function included(C) {
  const out = [];
  C.matched.forEach(r => { if (!S.x.has(r.t.id)) out.push({ t: r.t, r, tier: r.tier }); });
  C.across.forEach(t => { if (!S.x.has(t.id)) out.push({ t, r: null, tier: 'across_all' }); });
  [...S.i].forEach(id => { const t = X.TM[id]; if (t && !out.some(o => o.t.id === id)) out.push({ t, r: null, tier: 'manual' }); });
  return out;
}

/* ---------- export ---------- */
/* product-pack-everyday-account-mobile-app.csv: product and channels in the name so packs do not overwrite each other */
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function packName(C) {
  const parts = C.prod ? [lab.cp[C.prod.id]].concat(C.chs.map(c => lab.cc[c.id])) : [];
  let s = slug(parts.join(' '));
  if (s.length > 80) s = s.slice(0, 81).replace(/-[^-]*$/, '');   // cap at 80 characters, cut at a word boundary
  return 'product-pack' + (s ? '-' + s : '') + '.csv';
}
function exportPack() {
  const C = compute(), inc = included(C), rows = [];
  const head = ['record_type', 'product', 'channels', 'typology_id', 'typology', 'tier', 'matched_channels', 'matched_payment_rails', 'matched_customer_segments', 'consumer_rationale',
    'question_id', 'question', 'answer_id', 'answer', 'implied_tags', 'indicator_id', 'indicator', 'signal_strength (canonical, indicative, not a risk score)', 'control_id', 'control', 'control_type', 'note'];
  const row = o => head.map(h => o[h] == null ? '' : o[h]);
  const pn = C.prod ? lab.cp[C.prod.id] : '', cn = C.chs.map(c => lab.cc[c.id]).join('; ');
  rows.push(head);
  rows.push(row({ record_type: 'note', note: 'Relevance by exposure overlap, not a risk rating. Tiers describe specificity of fit (strong = product, channel, payment rails and customer segments overlap; possible = one of rails or segments; base = product and channel only; across_all = cross-cutting; manual = added by the user), not risk. The institution assesses applicability and risk. Exposure tags are AI-inferred and unreviewed (draft v0.1).' }));
  if (S.p && PROF[S.p]) rows.push(row({ record_type: 'note', note: 'Started from illustrative example profile: ' + PROF[S.p].n + ' (not a real product)' }));
  rows.push(row({ record_type: 'product', product: pn, channels: cn }));
  const vq = new Set([Q01, Q02].concat(C.prod && C.chs.length ? visQs(C.prod.id, C.chs.map(c => c.id)) : []));
  Q.questions.filter(q => vq.has(q)).forEach(q => q.o.filter(o => S.a.has(o.id)).forEach(o => rows.push(row({
    record_type: 'product_answer', product: pn, channels: cn, question_id: q.id, question: q.t, answer_id: o.id, answer: o.l,
    implied_tags: [['pr', 'Product'], ['ch', 'Channels'], ['rl', 'Payment rails'], ['sg', 'Customer segments']].filter(d => (o.m[d[0]] || []).length).map(d => d[1] + ': ' + o.m[d[0]].map(v => d[0] === 'pr' ? lab.cp[v] : d[0] === 'ch' ? lab.cc[v] : lbl(d[0], v)).join(', ')).join('; ') }))));
  inc.forEach(o => rows.push(row({
    record_type: 'typology', product: pn, channels: cn, typology_id: o.t.id, typology: o.t.n, tier: o.tier,
    matched_channels: o.r ? o.r.mc.map(c => lab.cc[c]).join('; ') : '', matched_payment_rails: o.r ? o.r.rl.map(v => lbl('rl', v)).join('; ') : '',
    matched_customer_segments: o.r ? o.r.sg.map(v => lbl('sg', v)).join('; ') : '', consumer_rationale: o.t.cn.rt || '' })));
  inc.forEach(o => (X.L[o.t.id] || []).forEach(([iid, cs]) => cs.forEach(c => rows.push(row({
    record_type: 'linkage', product: pn, channels: cn, typology_id: o.t.id, typology: o.t.n, tier: o.tier, indicator_id: iid, indicator: X.IM[iid].n,
    'signal_strength (canonical, indicative, not a risk score)': X.IM[iid].s, control_id: c, control: X.CM[c].n, control_type: X.CM[c].t })))));
  FC.download(packName(C), FC.csv(rows));
  FC.toast('CSV downloaded');
}

/* ---------- grid ---------- */
const GFOLD = 8;
function gridHtml() {
  const ps = Object.keys(lab.cp), cs = Object.keys(lab.cc);
  /* each cell is shaded on one sequential accent scale from the smallest to the largest count (--g 0..1), so hotspots
     stand out; the darkest step is light enough that the count keeps 4.5:1 in both themes */
  const cnt = {}; ps.forEach(p => cs.forEach(c => { cnt[p + '~' + c] = baseSet(p, c).length; }));
  const vals = Object.values(cnt), lo = Math.min(...vals), hi = Math.max(...vals), g = n => hi > lo ? ((n - lo) / (hi - lo)).toFixed(3) : '0';
  let h = '<section class="gridv" aria-label="Product by channel grid"><p class="note">Counts of linked typologies, not risk. The ' + X.T.filter(t => t.x).length + ' cross-cutting typologies apply across all products and are not counted. Tags are AI-inferred and unreviewed.</p>' +
    '<p class="gkey"><span>' + lo + '</span><i aria-hidden="true"></i><span>' + hi + '</span><span class="gkt">typologies per cell; stronger shading links more</span></p>' +
    '<div class="gscroll" id="gscroll"><table class="gtab"><caption class="sr">Typologies linked to each consumer product and channel</caption><thead><tr><th scope="col">Product</th>' + cs.map(c => '<th scope="col">' + esc(lab.cc[c]) + '</th>').join('') + '</tr></thead><tbody>' +
    ps.map(p => '<tr><th scope="row">' + esc(lab.cp[p]) + '</th>' + cs.map(c => {
      const n = cnt[p + '~' + c], on = ui.grid && ui.grid.p === p && ui.grid.c === c;
      return '<td><button type="button" class="gcell" data-g="' + g(n) + '" data-gp="' + p + '" data-gc="' + c + '" aria-pressed="' + !!on + '" data-focus="g-' + p + '-' + c + '"><b>' + n + '</b><span class="sr"> typologies for ' + esc(lab.cp[p]) + ' via ' + esc(lab.cc[c]) + '</span></button></td>';
    }).join('') + '</tr>').join('') + '</tbody></table></div>';
  if (ui.grid) {
    /* the cell list is grouped by domain (catalogue order, then name) and folds after the first GFOLD cards */
    const { p, c } = ui.grid, l = baseSet(p, c), all = !!ui.open.grid, fold = l.length > GFOLD + 1;
    let k = 0;
    const groups = X.domains.map(d => ({ d, ts: l.filter(t => t.d === d).sort((a, b) => a.n.localeCompare(b.n)) })).filter(x => x.ts.length);
    const body = groups.map(x => {
      const cards = x.ts.map(t => {
        const hid = fold && !all && k++ >= GFOLD;
        return '<article class="mcard"' + (hid ? ' hidden' : '') + '><div class="top2"><h4>' + MARK.t + '<span class="nm" dir="auto">' + esc(t.n) + '</span></h4><div class="acts"><a class="btn quiet sm" href="/browse#' + t.id + '">Follow the flow<span class="sr"> ' + esc(t.n) + '</span></a></div></div><p class="dom">' + nOf(t.ni, 'indicator') + ' · ' + nOf(t.nc, 'control') + '</p></article>';
      });
      const allHid = cards.every(h => h.startsWith('<article class="mcard" hidden'));
      return '<section class="gdom"' + (allHid ? ' hidden' : '') + '><h3 class="gdh">' + esc(lab.dom[x.d] || x.d) + ' <span class="n">(' + x.ts.length + ')</span></h3><div class="rows">' + cards.join('') + '</div></section>';
    }).join('');
    h += '<div class="glist" id="glist" tabindex="-1"><h2>' + esc(lab.cp[p]) + ' via ' + esc(lab.cc[c]) + ' <span class="n">(' + l.length + ')</span></h2>' +
      '<p class="acts"><button type="button" class="btn quiet sm" data-backgrid data-focus="backgrid">Back to grid</button><a class="btn sm" href="/browse#cb=' + p + '~' + c + '">Browse in the catalogue</a><button type="button" class="btn sm" data-assess="' + p + '~' + c + '">Assess this product</button></p>' +
      '<div id="glbody">' + body + '</div>' +
      (fold ? '<button type="button" class="more gmore" data-gmore aria-controls="glbody" aria-expanded="' + all + '" data-focus="gmore">' + (all ? 'Show fewer' : 'Show all ' + l.length + ' typologies') + '</button>' : '') + '</div>';
  } else h += '<p class="note gsel">Select a cell to list its typologies.</p>';
  return h + '</section>';
}
function paintGrid() {
  const box = $('#pmgrid');
  box.innerHTML = gridHtml();
  $$('.gcell', box).forEach(b => b.style.setProperty('--g', b.dataset.g || '0'));
}

/* ---------- shell ---------- */
function shell() {
  root.innerHTML =
    /* the two views are tabs: a left-aligned row with an accent underline on the selected one */
    '<div class="pmtabs" role="tablist" aria-label="View"><button type="button" role="tab" id="tab-assess" aria-controls="pmassess" data-tab="assess">Assess a product</button><button type="button" role="tab" id="tab-grid" aria-controls="pmgrid" data-tab="grid">Product by channel grid</button></div>' +
    '<div id="resume" class="resume" role="region" aria-label="Saved answers" hidden></div>' +
    '<div class="pmbar"><div class="field"><label for="prof">Start from an example <span class="illus">illustrative</span></label><select id="prof"><option value="">None: start blank</option>' +
    Q.profiles.map(p => '<option value="' + esc(p.id) + '">' + esc(p.n) + '</option>').join('') + '</select></div>' +
    /* Copy link is the everyday action; Reset (undoable) sits after it as a quiet text button */
    '<div class="acts"><button type="button" class="btn" id="share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>Copy link</button><button type="button" class="btn quiet" id="reset">Reset</button></div>' +
    '<p id="profnote" class="pnote"></p></div>' +
    '<div class="pmbody" id="pmassess" role="tabpanel" aria-labelledby="tab-assess"' + (S.g ? ' hidden' : '') + '><section class="pmflow" aria-label="How the typologies got here"><p class="flowsay" id="pmsay"></p><div id="pmstage"></div><div class="stagefoot"><p class="caption" id="pmwidth"></p><button type="button" class="btn quiet st-motion" data-motionbtn hidden></button></div></section>' +
    '<div class="qcol" id="qcol" tabindex="-1"><div id="steps"></div></div><aside class="res" id="results" aria-label="Results" tabindex="-1"></aside></div>' +
    '<div id="pmgrid" role="tabpanel" aria-labelledby="tab-grid"' + (S.g ? '' : ' hidden') + '></div>' +
    '<p class="sr" id="pmlive" aria-live="polite"></p>' +
    '<div class="pmdock" id="pmdock" role="region" aria-label="Results summary" hidden><div class="dtxt"><p id="docktally"></p><p id="dockprog"></p></div><button type="button" class="btn sm" id="dockview">Results<span class="sr"> below</span></button><button type="button" class="btn pri sm" id="dockpack" disabled>Export</button></div>';
  $('#prof').value = S.p; profNote(); paintSteps(); if (S.g) paintGrid();
  tabsFor(); barFor();
  offerResume();
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { resSeen = es.some(e => e.isIntersecting); dock(); }).observe($('#results'));
  matchMedia('(width<840px)').addEventListener('change', dock);
  $('#results').addEventListener('scroll', fade, { passive: true });
  window.addEventListener('resize', fade, { passive: true });
}
/* narrow screens: the results sit below the questions, so a bottom bar carries the tally, progress, a jump and the export.
   It shows once a product and channel are chosen, and hides while the results panel itself is on screen. */
let resSeen = false, dockOk = false;
function dock() {
  const d = $('#pmdock'); if (!d) return;
  const on = !S.g && dockOk && !resSeen;
  d.hidden = !on; document.body.classList.toggle('has-dock', on && matchMedia('(width<840px)').matches);
}
/* ---------- remembered answers: opt-in resume ---------- */
function describeSaved() {
  const snap = enc(), g0 = ui.grid; dec(SAVED);
  const p = product(), n = channels().length, has = hasAnswers(), pg = progress(), xn = S.x.size;
  dec(snap); ui.grid = g0;
  if (!has) return '';
  const bits = p ? [p.opt.l].concat(n ? [n + ' channel' + (n === 1 ? '' : 's')] : []) : ['answers saved'];
  if (pg) bits.push(pg.done + ' of ' + pg.of + ' questions answered');
  if (xn) bits.push(xn + ' excluded');
  return bits.join(', ');
}
function offerResume() {
  const box = $('#resume'); if (!box || !SAVED) return;
  const d = describeSaved(); if (!d) return;
  box.innerHTML = '<p><strong>Saved on this device.</strong> Your last assessment (' + esc(d) + ') is stored in this browser only and has not been loaded.</p>' +
    '<div class="acts"><button type="button" class="btn pri" id="resumebtn">Resume<span class="sr"> your last assessment on this device</span></button>' +
    '<button type="button" class="btn quiet" id="forgetbtn">Forget<span class="sr"> saved answers</span></button>' +
    '<button type="button" class="btn quiet" id="dismissbtn" aria-label="Dismiss, keep saved answers">Dismiss</button></div>';
  box.hidden = false;
}
function hideResume() { const b = $('#resume'); if (b) { b.hidden = true; b.innerHTML = ''; } }
function applyState() { $('#prof').value = S.p; profNote(); paintSteps(); renderResults(); applyTab(); }
/* rebuilding the steps (product or channel changed) keeps keyboard focus on the same answer */
function paintSteps() {
  const st = $('#steps'); if (!st) return;
  const a = document.activeElement, keep = a && st.contains(a) && a.matches('input') ? a.value : null;
  st.innerHTML = stepsHtml();
  setProg($('.qbar i', st), progress());
  if (keep) { const el = $('input[value="' + keep + '"]', st); if (el) el.focus({ preventScroll: true }); }
}
/* the example's description carries its "illustrative only" sentence once, at the end; the label already has the badge */
const ILLUS = /^Illustrative only, not an assessment of any real product\.\s*/;
function profNote() {
  const p = PROF[S.p];
  $('#profnote').innerHTML = p ? '<span>' + esc(p.d.replace(ILLUS, '')) + ' Illustrative only, not an assessment of any real product. Edit any answer.</span>' : '';
}
function changed(rebuild) { save(); if (rebuild) paintSteps(); else syncInputs(); renderResults(); }
function syncInputs() { $$('#steps input', root).forEach(i => { i.checked = S.a.has(i.value); }); }
function tabsFor() {
  $$('.pmtabs [role=tab]', root).forEach(b => { const on = (b.dataset.tab === 'grid') === S.g; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
}
function applyTab() {
  const g = S.g;
  tabsFor();
  $('#pmassess').hidden = g; $('#pmgrid').hidden = !g;
  if (g) paintGrid(); else renderResults();
  barFor(); dock();
}
/* the grid tab ignores the example profile and answers, so their controls step aside there, and the heading and lede
   say what is shown */
const H1 = $('h1.pagetitle'), DOCT = document.title;
const LEDE = $('.pmhead > .lede');
const GH1 = 'Typologies by product and channel';
const GLEDE = 'Every consumer product against every channel. Each cell counts the typologies linked to that pair in the catalogue; select one to list them. The grid does not use your answers.';
/* both versions of the heading and of the lede share one grid cell and the inactive one is hidden (visibility, so it
   is not read out), so each keeps the height of the taller version and switching tabs never moves the tab row */
const pair = (el, a) => { if (!el) return null; el.innerHTML = '<span class="swap"><span>' + el.innerHTML + '</span><span>' + esc(a) + '</span></span>'; return el.firstChild; };
const H1P = pair(H1, GH1), LEDEP = pair(LEDE, GLEDE);
function barFor() {
  const g = S.g;
  $('#prof').closest('.field').hidden = g; $('#reset').hidden = g; $('#profnote').hidden = g;
  [H1P, LEDEP].forEach(p => { if (p) p.dataset.on = g ? '2' : '1'; });
  document.title = g ? 'Product by channel grid | ' + DOCT : DOCT;
}
function setTab(g) { S.g = g; save(); applyTab(); }
let lastQ = null;   // the last answer touched, so "Back to questions" returns to it
let flowDraw = null;
const focusFirst = sel => { const el = $(sel, root); if (el) el.focus({ preventScroll: true }); return el; };
shell();
/* the flow above the questions: picking a product there is the same as ticking it in step 1 */
flowDraw = FC.mapperFlow($('#pmstage'), { X,
  pick(p) {
    const o = Q01.o.find(o => o.m.pr && o.m.pr[0] === p); if (!o) return;
    Q01.o.forEach(x => S.a.delete(x.id)); S.a.add(o.id); lastQ = o.id; changed(true);
    if (FC.input === 'kbd') focusFirst('#step1 input:checked');
  },
  jump(k) { const h = $('#tier-' + ({ across_all: 'across', manual: 'man' }[k] || k) + '-h'); if (h) { h.tabIndex = -1; h.scrollIntoView({ block: 'center' }); h.focus({ preventScroll: true }); } }
});
renderResults();

root.addEventListener('change', e => {
  const inp = e.target;
  if (inp.id === 'prof') {
    const snap = snapshot();
    S.p = inp.value; S.x.clear(); S.i.clear(); S.a = new Set(S.p ? PROF[S.p].a.filter(id => OPT[id]) : []);
    profNote(); ui.animate = true; ui.open = {}; changed(true);
    offerUndo(snap, S.p ? 'Previous answers replaced by the example.' : 'Answers cleared.', inp);
    return;
  }
  if (inp.id === 'addsel') {
    const id = inp.value; if (!id) return;
    S.i.add(id); S.x.delete(id); changed();
    const back = $('#addsel'); if (back) back.focus({ preventScroll: true });
    FC.toast('Added ' + X.TM[id].n + ' under "Added by you".', { label: 'Undo', back, run: () => { S.i.delete(id); changed(); FC.toast('Removed ' + X.TM[id].n); } });
    if (FC.input === 'kbd' && back && document.contains(back)) back.focus({ preventScroll: true });
    return;
  }
  if (inp.matches('#steps input')) {
    const o = OPT[inp.value], q = QOF[inp.value];
    lastQ = inp.value;
    if (q.ty === 'single') { q.o.forEach(x => S.a.delete(x.id)); S.a.add(o.id); }
    else if (inp.checked) {
      const none = x => !['pr', 'ch', 'rl', 'sg'].some(s => (x.m[s] || []).length);
      if (q.id !== 'Q02') { if (none(o)) q.o.forEach(x => S.a.delete(x.id)); else q.o.filter(none).forEach(x => S.a.delete(x.id)); }
      S.a.add(o.id);
    } else S.a.delete(o.id);
    changed(q.id === 'Q01' || q.id === 'Q02');
  }
});
root.addEventListener('keydown', e => {
  const t = e.target; if (!t.matches || !t.matches('.pmtabs [role=tab]')) return;
  const tabs = $$('.pmtabs [role=tab]', root), i = tabs.indexOf(t);
  const j = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
  if (j < 0) return;
  e.preventDefault(); setTab(tabs[j].dataset.tab === 'grid'); tabs[j].focus();
});
root.addEventListener('click', e => {
  const t = e.target.closest('button,a,summary'); if (!t) return;
  if (t.id === 'resumebtn') {
    const s = SAVED; SAVED = ''; hideResume();
    dec(s); S.g = false; ui.animate = true; ui.open = {}; applyState(); save();
    focusFirst('#step1 input:checked') || focusFirst('#step1 input');
    FC.toast('Saved answers restored'); return;
  }
  if (t.id === 'forgetbtn') { try { localStorage.removeItem(KEY); } catch (e) {} SAVED = ''; hideResume(); focusFirst('#prof'); FC.toast('Saved answers forgotten'); return; }
  if (t.id === 'dismissbtn') { SAVED = ''; hideResume(); focusFirst('#prof'); return; }
  if (t.dataset.try) {
    const sel = $('#prof'); sel.value = t.dataset.try; sel.dispatchEvent(new Event('change', { bubbles: true }));
    focusFirst('#step1 input:checked'); return;
  }
  if (t.dataset.tog) { const id = t.dataset.tog; S.x.has(id) ? S.x.delete(id) : S.x.add(id); changed(); }
  else if (t.dataset.rm) { S.i.delete(t.dataset.rm); changed(); focusFirst('#addsel'); }
  else if (t.dataset.clr) { const q = t.dataset.clr; QBY[q].o.forEach(o => S.a.delete(o.id)); changed(true); focusFirst('input[name="' + q + '"]'); }
  else if (t.id === 'reset') { const snap = snapshot(); S.a.clear(); S.x.clear(); S.i.clear(); S.p = ''; $('#prof').value = ''; profNote(); ui.open = {}; changed(true); offerUndo(snap, 'Answers cleared.', t); }
  else if (t.id === 'share') { save(); FC.copy(location.href); }
  else if (t.id === 'pack' || t.id === 'dockpack') { if (!t.disabled) exportPack(); }
  else if (t.id === 'dockview') { const r = $('#results'); r.scrollIntoView({ block: 'start' }); r.focus({ preventScroll: true }); }
  else if (t.dataset.backq !== undefined) {
    const el = lastQ && $('#steps input[value="' + lastQ + '"]', root);
    if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
    else { const s3 = $('#step3') || $('#qcol'); s3.scrollIntoView({ block: 'start' }); $('#qcol').focus({ preventScroll: true }); }
  }
  else if (t.dataset.tmore) {
    const key = t.dataset.tmore, all = !ui.open[key], sec = t.closest('.tier');
    ui.open[key] = all;
    $$('.mcard', sec).forEach((c, n) => { c.hidden = !all && n >= FEW; });
    t.setAttribute('aria-expanded', String(all));
    t.textContent = moreText(all, t.dataset.n, t.dataset.title);
    if (all) { const f = $$('.mcard', sec)[FEW]; if (f && FC.input === 'kbd') $('a,button', f).focus(); }
    fade();
  }
  else if (t.dataset.gmore !== undefined) {
    ui.open.grid = !ui.open.grid; paintGrid();
    if (ui.open.grid) { const f = $$('#glbody .mcard')[GFOLD]; if (f && FC.input === 'kbd') $('a', f).focus(); else focusFirst('[data-focus="gmore"]'); }
    else focusFirst('[data-focus="gmore"]');
  }
  else if (t.dataset.backgrid !== undefined) {
    const gs = $('#gscroll'); if (gs) gs.scrollIntoView({ block: 'center' });
    if (ui.grid) focusFirst('[data-focus="g-' + ui.grid.p + '-' + ui.grid.c + '"]');
  }
  else if (t.dataset.tab) setTab(t.dataset.tab === 'grid');
  else if (t.dataset.gp) {
    ui.grid = { p: t.dataset.gp, c: t.dataset.gc }; ui.open.grid = false; paintGrid(); save();
    const f = $('[data-focus="g-' + ui.grid.p + '-' + ui.grid.c + '"]'); if (f) f.focus({ preventScroll: true });
    const g = $('#glist');
    if (g) {
      FC.enter($$('.mcard:not([hidden])', g).slice(0, 12), 0);
      const calm = !FC.motionOK() || matchMedia('(prefers-reduced-motion: reduce)').matches;
      g.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
      const n = baseSet(ui.grid.p, ui.grid.c).length, live = $('#pmlive');
      if (live) live.textContent = n + ' typolog' + (n === 1 ? 'y' : 'ies') + ' for ' + lab.cp[ui.grid.p] + ' via ' + lab.cc[ui.grid.c] + ', listed below the grid.';
    }
  }
  else if (t.dataset.assess) {
    const [p, c] = t.dataset.assess.split('~');
    Q01.o.concat(Q02.o).forEach(o => S.a.delete(o.id));
    const po = Q01.o.find(o => o.m.pr && o.m.pr[0] === p), co = Q02.o.find(o => o.m.ch && o.m.ch[0] === c);
    if (po) S.a.add(po.id); if (co) S.a.add(co.id);
    S.p = ''; $('#prof').value = ''; profNote(); ui.animate = true; setTab(false); changed(true);
    $('#pmassess').scrollIntoView({ block: 'start' }); focusFirst('#step1 input:checked');
  }
});
root.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.g) ui.open[d.dataset.g] = d.open; if (d.dataset && d.dataset.d) ui.det[d.dataset.d] = d.open; fade(); }, true);
window.addEventListener('hashchange', () => { dec(location.hash.slice(1)); applyState(); });
})();
