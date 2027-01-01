/* Two ways to look things up. FC.lookup finds entries by name, ID or description. FC.trace matches typed words to red
   flags, for the flow. Both match words and nothing else: no model runs here. Neither ranks risk. */
(function () {
'use strict';
const { esc } = FC;
const KEEP = /(ss|us|is)$/;
const stem = w => {
  w = w.toLowerCase();
  if (w.length < 4) return w;
  if (/ly$/.test(w) && w.length > 5) w = w.slice(0, -2);
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(sses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (/ing$/.test(w) && w.length > 5) return w.slice(0, -3);
  if (/ed$/.test(w) && w.length > 4) return w.slice(0, -2);
  if (/s$/.test(w) && !KEEP.test(w)) return w.slice(0, -1);
  return w;
};
const words = t => String(t).toLowerCase().match(/[a-z0-9]+/g) || [], stems = t => words(t).map(stem);

/* ---------- entries by name, ID or description ---------- */
let docs = null, byId = {}, texts = null;
function corpus(X) {
  if (docs) return docs;
  docs = [];
  const add = (k, r) => { const hay = r.n + (k === 't' ? ' ' + (X.labels.dom[r.d] || '') : ''); const d = { k, r, idL: r.id.toLowerCase(), nameL: r.n.toLowerCase(), hay: new Set(stems(hay)), hayL: hay.toLowerCase(), text: '', set: new Set(), run: '' }; docs.push(d); byId[r.id] = d; };
  X.T.forEach(r => add('t', r)); X.I.forEach(r => add('i', r)); X.C.forEach(r => add('c', r));
  return docs;
}
FC.loadText = () => texts || (texts = FC.getJSON('/data/search.json').then(d => {
  ['T', 'I', 'C'].forEach(g => d[g].forEach(row => { const o = byId[row[0]]; if (!o) return; o.text = row[2] + (row[3] ? ' ' + row[3] : ''); const s = stems(o.text); o.set = new Set(s); o.run = ' ' + s.join(' ') + ' '; }));
}).catch(() => { texts = null; }));
/* exact ID, then ID prefix, name starts with, name contains, every word in the name, then a similar word, then the description */
const alike = (d, t) => (same[t] || []).some(x => d.hay.has(x[0]));
function score(d, ql, toks, ts) {
  if (d.idL === ql) return 1000;
  if (ql.length >= 3 && /\d|-/.test(ql) && d.idL.startsWith(ql)) return 900;
  if (d.nameL.startsWith(ql)) return 800;
  if (d.nameL.includes(ql)) return 700;
  if (toks.every((t, n) => d.hayL.includes(t) || d.hay.has(ts[n]))) return 600;
  if (toks.every((t, n) => d.hayL.includes(t) || d.hay.has(ts[n]) || alike(d, ts[n]))) return 500;
  if (d.set.size && toks.every((t, n) => d.hayL.includes(t) || d.hay.has(ts[n]) || d.set.has(ts[n]))) return 300 + (d.run.includes(' ' + ts.join(' ') + ' ') ? 50 : 0);
  return 0;
}
function snippet(d, ts) {
  const hits = [], re = /[A-Za-z0-9]+/g; let m;
  while ((m = re.exec(d.text))) if (ts.includes(stem(m[0]))) hits.push([m.index, m.index + m[0].length]);
  if (!hits.length) return '';
  const from = Math.max(0, hits[0][0] - 36), to = Math.min(d.text.length, from + 110);
  let out = '', pos = from;
  hits.filter(h => h[0] >= from && h[1] <= to).forEach(h => { out += esc(d.text.slice(pos, h[0])) + '<mark>' + esc(d.text.slice(h[0], h[1])) + '</mark>'; pos = h[1]; });
  return (from ? '...' : '') + out + esc(d.text.slice(pos, to)) + (to < d.text.length ? '...' : '');
}
FC.lookup = (X, text, max) => {
  text = text.trim().replace(/\s+/g, ' ');
  const ql = text.toLowerCase(), toks = ql.split(' ').filter(Boolean), ts = toks.map(stem);
  if (!toks.length) return { list: [], more: 0, exact: null };
  const hits = corpus(X).map(d => ({ d, k: d.k, r: d.r, s: score(d, ql, toks, ts) })).filter(h => h.s)
    .sort((a, b) => b.s - a.s || (a.k === 't' ? 0 : 1) - (b.k === 't' ? 0 : 1) || (b.r.u || 0) - (a.r.u || 0) || a.r.n.localeCompare(b.r.n));
  const per = { t: 0, i: 0, c: 0 }, pick = hits.filter(h => per[h.k]++ < Math.ceil(max / 2)).slice(0, max);
  pick.forEach(h => { h.why = h.s < 600 ? snippet(h.d, ts) : ''; });
  const exact = hits.find(h => h.d.idL === ql || h.d.nameL === ql);
  return { list: pick, more: hits.length - pick.length, exact: exact || null };
};

/* ---------- typed words to red flags ---------- */
const STOP = new Set('a an and are as at be been but by do does for from had has have he her his i if in into is it its just keep me more my not of on or our she so some than that the their them then there they this to us very was we were what when which who will with you your account accounts customer customers'.split(' '));
const same = Object.create(null); Object.keys(window.FC_SIMILAR || {}).forEach(k => { same[stem(k)] = window.FC_SIMILAR[k].map(w => [stem(w), w]); });
let rows = null, seen = null;
FC.trace = async (X, text) => {
  const ask = [...new Map(words(text).filter(w => !STOP.has(w) && w.length > 1).map(w => [stem(w), w]))].slice(0, 12);
  if (!ask.length) return { hits: [], used: [], empty: true };
  if (!rows) {   // names, descriptions, how each shows up in a typology, and the typology's name
    const [d, all] = await Promise.all([FC.getJSON('/data/trace.json'), FC.getJSON('/data/search.json')]), about = new Map(all.I.map(r => [r[0], stems(r[2])]));
    rows = []; seen = new Map();
    Object.keys(d).forEach(t => d[t].forEach(([i, own, cx]) => {
      const r = { t, i, n: new Set(stems(X.IM[i].n + ' ' + own)), c: new Set(stems(cx).concat(about.get(i) || [])), h: new Set(stems(X.TM[t].n)) };
      rows.push(r); new Set([...r.n, ...r.c, ...r.h]).forEach(w => seen.set(w, (seen.get(w) || 0) + 1));
    }));
  }
  const used = new Map(), by = new Map();
  rows.forEach(r => {
    let s = 0, hit = 0; const via = [];
    ask.forEach(([w, typed]) => {
      const inSet = set => { if (set.has(w)) return 1; const o = (same[w] || []).find(x => set.has(x[0])); if (o) via.push([typed, o[1]]); return o ? .7 : 0; };
      const v = inSet(r.n) * 2.4 + inSet(r.c) * 1.8 + inSet(r.h) * 1.2;
      if (v) { hit++; s += v * Math.min(4.5, Math.log(rows.length / (seen.get(w) || 40) + 1)); }
    });
    if (!s) return;
    s *= Math.pow(hit / ask.length, 1.5);
    const e = by.get(r.i) || { i: r.i, s: 0, at: [], via: [] };
    if (s > e.s) { e.s = s; e.via = via; }
    e.at.push([r.t, s]); by.set(r.i, e);
  });
  const all = [...by.values()].sort((a, b) => b.s - a.s || X.IM[a.i].n.localeCompare(X.IM[b.i].n)), hits = all.filter(e => e.s >= all[0].s * .25);
  hits.forEach(e => { e.at.sort((a, b) => b[1] - a[1]); e.via.forEach(([a, b]) => used.set(a + '|' + b, [a, b])); });
  return { hits, used: [...used.values()] };
};
})();
