/* The flow above the product mapper's results. With no product chosen it shows all seven products by channel and domain;
   once a product and channel are chosen it shows how each typology in the pack got there. The mapper's own rules in
   product.js decide every match: this only draws them, and its total always equals the pack.
   FC.mapperFlow(host, { X, pick(product id), jump(tier key) }) returns draw(C, included) where C is what compute() found. */
(function () {
'use strict';
const FIT = [['strong', 'Strong fit'], ['possible', 'Possible fit'], ['base', 'Base fit'], ['across_all', 'All products'], ['manual', 'Added by you']];
const phone = matchMedia('(width<840px)');
FC.mapperFlow = function (host, { X, pick, jump }) {
  const lab = X.labels; let last = null, was = '';
  const flow = FC.stream(host, {
    label: 'Flow from product to typologies, by domain',
    onpick(k) { const n = flow.node(k); if (n.prod) pick(n.prod); else if (n.fit) jump(n.fit); },
    onhover(k) { const n = k && flow.node(k); flow.light(n ? p => p.p[n.c] === k : null); }
  });
  /* read out after a name: how many different typologies pass through it, not the width */
  const count = (paths, at, k) => { const n = new Set(paths.filter(p => p.p[at] === k).map(p => p.t)).size; return ', ' + n + (n === 1 ? ' typology' : ' typologies'); };
  function draw(C, inc) {
    last = [C, inc]; const ph = phone.matches, chosen = !!(C.prod && C.chs.length), rows = [];
    if (chosen) inc.forEach(o => { const cs = o.r ? o.r.mc : ['none']; cs.forEach(c => rows.push([C.prod.id, c, o.tier, o.t.d, 1 / cs.length, o.t.id])); });
    else X.T.forEach(t => { if (!t.x && t.cn.r) t.cn.p.filter(p => !C.prod || p === C.prod.id).forEach(p => t.cn.c.forEach(c => rows.push([p, c, '', t.d, 1 / t.cn.c.length, t.id]))); });
    const paths = rows.map(([p, c, f, d, w, t]) => ({ t, p: chosen ? (ph ? [p, f, 'd-' + d] : [p, c, f, 'd-' + d]) : ph ? [p, 'd-' + d] : [p, c, 'd-' + d], w }));
    const ends = ph ? { side: 'l', x: W => W - 6, w: W => W * .42 } : { side: 'l', x: W => W - 6, w: () => 200 };
    const cols = [], at = () => cols.length;
    cols.push(chosen ? { head: 'Product', x: () => 0, w: ph ? null : W => Math.min(150, W * .16), side: 'r', cap: 200, nodes: [{ k: C.prod.id, l: lab.cp[C.prod.id], still: true }] }
      : { head: 'Product', x: () => 0, w: W => ph ? W * .42 : 190, side: 'r', gap: 4, nodes: Object.keys(lab.cp).map(p => ({ k: p, l: lab.cp[p], prod: p, sr: count(paths, 0, p) })) });
    if (!ph) { const n = at(); cols.push({ head: 'Channel', x: W => W * (chosen ? .3 : .42), w: () => 150, side: 'r', gap: 8, nodes: Object.keys(lab.cc).map(c => ({ k: c, l: lab.cc[c], still: true, sr: count(paths, n, c) })).concat({ k: 'none', l: 'Not tied to a channel', still: true }) }); }
    if (chosen) { const n = at(); cols.push({ head: 'Fit', x: W => W * (ph ? .22 : .55), w: W => ph ? W * .3 : 130, side: 'r', gap: 8, nodes: FIT.map(([k, l]) => ({ k, l: l + ' ' + Math.round(paths.filter(p => p.p[n] === k).reduce((s, p) => s + p.w, 0)), fit: k, sr: ' typologies' })) }); }
    { const n = at(); cols.push(Object.assign({ head: 'Domain', gap: 4, nodes: X.domains.map(d => ({ k: 'd-' + d, l: lab.dom[d], still: true, sr: count(paths, n, 'd-' + d) })) }, ends)); }
    const view = chosen + C.prod?.id + ph;
    flow.draw({ cols, paths, minH: 400, ramp: 'crime', settled: view === was }); was = view;
  }
  phone.addEventListener('change', () => { if (last) draw(...last); });
  return draw;
};
})();
