/* The flow engine. Draws columns of nodes joined by streams, on canvas, with real links and buttons for labels.
   FC.stream(host, { label, onpick(key), onhover(key or null), ontap(key) }) returns { draw, light, mark, node, wake }.
     draw({ cols, paths, minH, mini, ramp, settled }):  settled skips the opening sweep, for a small change to the same view
       cols:  [{ head, x(W), w(W), side: 'l' or 'r', min, gap, cap, nodes: [{ k, l, href, g, sr, still }] }]
              x is the bar's left edge, w the label width (0: no labels), side puts the label left or right of the bar;
              g starts a named group, sr is read out after the label, still makes the label plain text
       paths: [{ p: [node key in each column], w, ...anything the page wants to select by }]
     light(fn or null): keep the paths fn accepts, dim the rest
   Width is a count of paths, never a measure of risk. Positions are set from script: the security policy blocks
   inline styles. Moving dashes stop when motion is paused or reduced, off screen, or in a hidden tab. */
(function () {
'use strict';
const { esc } = FC, reduce = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(width<840px)');
const BAR = 6;

/* one Pause for every flow on the site, kept in this browser */
let paused = false;
try { paused = localStorage.getItem('fc-motion') === 'off'; } catch (e) {}
const live = new Set();
FC.motion = {
  moving: () => !paused && !reduce.matches && document.documentElement.dataset.motion !== 'off',
  toggle() { paused = !paused; try { localStorage.setItem('fc-motion', paused ? 'off' : 'on'); } catch (e) {} live.forEach(s => s.wake()); FC.motion.sync(); },
  sync() {
    document.querySelectorAll('[data-motionbtn]').forEach(b => {
      b.hidden = reduce.matches;
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (paused ? 'M7 4.500v15l12-7.500z' : 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z') + '"/></svg>' + (paused ? 'Play motion' : 'Pause motion');
    });
  }
};
document.addEventListener('click', e => { if (e.target.closest('[data-motionbtn]')) FC.motion.toggle(); });
reduce.addEventListener('change', () => { live.forEach(s => s.wake()); FC.motion.sync(); });

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a) => 'rgba(' + c.map(v => Math.round(v)).join(',') + ',' + a + ')';

FC.stream = function (host, opt) {
  host.classList.add('stream');
  host.innerHTML = '<div class="st-heads" aria-hidden="true"></div><div class="st-box"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas>' +
    '<div class="st-labels" role="group"></div><span class="st-probe" hidden><i></i><i></i><i></i><i></i></span></div>';
  const heads = host.querySelector('.st-heads'), box = host.querySelector('.st-box'), labels = host.querySelector('.st-labels');
  const [still, moving] = host.querySelectorAll('canvas'), g = still.getContext('2d'), d = moving.getContext('2d');
  labels.setAttribute('aria-label', opt.label);
  let M = null, nodes = new Map(), links = [], W = 0, H = 0, X0 = 0, X1 = 1, on = null, born = 0, dots = [], raf = 0, last = 0, seen = true, ramp = null;

  function colours() {
    const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ramp = [...host.querySelectorAll('.st-probe i')].map(e => {
      px.clearRect(0, 0, 1, 1); px.fillStyle = getComputedStyle(e).color; px.fillRect(0, 0, 1, 1);
      return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3);
    });
  }
  const hue = t => { const [a, b, c] = M.ramp === 'crime' ? [ramp[1], ramp[1], ramp[0]] : ramp; return t < .55 ? mix(a, b, t / .55) : mix(b, c, (t - .55) / .45); };
  const along = x => Math.max(0, Math.min(1, (x - X0) / (X1 - X0 || 1)));

  function build(m) {
    M = m; nodes = new Map(); links = []; const by = new Map();
    m.cols.forEach((c, i) => c.nodes.forEach(n => { n.c = i; n.w = 0; n.in = []; n.out = []; nodes.set(n.k, n); }));
    m.paths.forEach((p, id) => {
      const w = p.w || 1;
      p.p.forEach(k => { nodes.get(k).w += w; });
      for (let i = 0; i < p.p.length - 1; i++) {
        const key = p.p[i] + '\n' + p.p[i + 1]; let l = by.get(key);
        if (!l) { l = { a: nodes.get(p.p[i]), b: nodes.get(p.p[i + 1]), w: 0, ids: new Map() }; by.set(key, l); links.push(l); l.a.out.push(l); l.b.in.push(l); }
        l.w += w; l.ids.set(id, (l.ids.get(id) || 0) + w);
      }
    });
    m.cols.forEach(c => { c.nodes = c.nodes.filter(n => n.w); });
  }

  function labelHtml() {
    return M.cols.map((c, i) => !c.w || M.mini ? '' : c.nodes.map(n => {
      const inner = '<span class="st-l" dir="auto"><span>' + esc(n.l) + '</span></span>' + (n.sr ? '<span class="sr">' + esc(n.sr) + '</span>' : '');
      const at = ' class="st-n' + (c.side === 'l' ? ' st-left' : '') + (n.more ? ' st-more' : '') + '" data-k="' + esc(n.k) + '" data-c="' + i + '"';
      return (n.g ? '<b class="st-g" data-g="' + esc(n.k) + '">' + esc(n.g) + '</b>' : '') +
        (n.still ? '<span' + at + '>' + inner + '</span>' : n.href ? '<a href="' + esc(n.href) + '"' + at + '>' + inner + '</a>' : '<button type="button"' + at + (n.sel || n.only ? ' aria-pressed="false"' : '') + '>' + inner + '</button>');
    }).join('')).join('');
  }

  function place(fresh) {
    W = box.clientWidth; if (!W || !M) return;
    if (fresh) { labels.innerHTML = labelHtml(); labels.querySelectorAll('.st-n').forEach(e => { nodes.get(e.dataset.k).el = e; }); labels.querySelectorAll('.st-g').forEach(e => { nodes.get(e.dataset.g).ge = e; }); }
    /* widths first, then one read of every height, so long names never overlap */
    M.cols.forEach(c => { c.at = c.x(W); c.lw = c.w && !M.mini ? c.w(W) : 0; if (c.lw) c.nodes.forEach(n => { n.el.style.height = ''; n.el.style.width = c.lw + 'px'; }); });
    M.cols.forEach(c => c.nodes.forEach((n, i) => {
      n.min = c.lw ? Math.max(44, n.el.offsetHeight) : M.mini ? 1 : c.min || 1.5;
      n.pre = n.ge ? (i ? 32 : 24) : 0;
    }));
    const gapOf = c => M.mini ? Math.min(5, 60 / c.nodes.length) : c.gap == null ? 4 : c.gap;
    const need = c => c.nodes.reduce((s, n) => s + n.min + n.pre + gapOf(c), 0);
    H = Math.ceil(M.mini ? M.minH : Math.max(M.minH || 0, ...M.cols.map(need)));
    box.style.height = H + 'px';
    M.cols.forEach(c => {
      const k = c.nodes.length; if (!k) return;
      const gap = gapOf(c), pre = c.nodes.reduce((s, n) => s + n.pre, 0), tot = c.nodes.reduce((s, n) => s + n.w, 0), free = H - pre - gap * (k - 1);
      let hs = c.nodes.map(n => Math.max(n.min, free * n.w / tot)), sum = hs.reduce((a, b) => a + b, 0);
      if (sum > free) { const spare = hs.map((h, i) => h - c.nodes[i].min), all = spare.reduce((a, b) => a + b, 0) || 1, cut = sum - free; hs = hs.map((h, i) => h - spare[i] / all * cut); }
      const cap = M.mini ? 16 : c.cap || 1e9;
      hs = hs.map((h, i) => Math.min(h, Math.max(cap, c.lw ? c.nodes[i].min : 0))); sum = hs.reduce((a, b) => a + b, 0);
      const air = k > 1 ? (H - pre - sum) / (k - 1) : 0;
      let y = k > 1 ? 0 : (H - pre - sum) / 2;
      c.nodes.forEach((n, i) => { y += n.pre; n.x = c.at; n.y = y; n.h = hs[i]; y += hs[i] + air; });
    });
    for (const n of nodes.values()) {
      n.out.sort((p, q) => p.b.y - q.b.y); n.in.sort((p, q) => p.a.y - q.a.y);
      let y = n.y, s = n.out.reduce((a, l) => a + l.w, 0);
      n.out.forEach(l => { l.ya = y; l.ha = n.h * l.w / s; y += l.ha; });
      y = n.y; s = n.in.reduce((a, l) => a + l.w, 0);
      n.in.forEach(l => { l.yb = y; l.hb = n.h * l.w / s; y += l.hb; });
      if (n.el) {
        const st = n.el.style, lw = M.cols[n.c].lw;
        st.height = Math.max(44, Math.min(n.h, n.min)) + 'px'; st.top = (n.y + n.h / 2 - Math.max(44, Math.min(n.h, n.min)) / 2) + 'px';
        st.left = (M.cols[n.c].side === 'l' ? n.x - lw - 8 : n.x + BAR + 4) + 'px';
        if (n.ge) { n.ge.style.left = (n.x - 4) + 'px'; n.ge.style.top = (n.y - 24) + 'px'; }
      }
    }
    heads.innerHTML = M.cols.map(c => c.head ? '<span>' + esc(c.head) + '</span>' : '').join('');
    let h = 0; M.cols.forEach((c, i) => {
      if (!c.head) return; const e = heads.children[h++], lastCol = i === M.cols.length - 1;
      if (lastCol && (!c.lw || c.side === 'l')) e.style.right = '0'; else if (c.side === 'l') e.style.right = (W - c.at - BAR) + 'px'; else e.style.left = c.at + 'px';
    });
    const r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(12e6 / (W * H)));
    [still, moving].forEach(c => { c.width = Math.round(W * r); c.height = Math.round(H * r); c.getContext('2d').setTransform(r, 0, 0, r, 0, 0); });
    X0 = M.cols[0].at; X1 = M.cols[M.cols.length - 1].at;
  }

  function band(l, f) {
    const x0 = l.a.x + BAR, x1 = l.b.x, m = (x0 + x1) / 2, ha = l.ha * f, hb = l.hb * f, ya = l.ya + (l.ha - ha) / 2, yb = l.yb + (l.hb - hb) / 2;
    g.beginPath(); g.moveTo(x0, ya); g.bezierCurveTo(m, ya, m, yb, x1, yb); g.lineTo(x1, yb + hb); g.bezierCurveTo(m, yb + hb, m, ya + ha, x0, ya + ha); g.closePath(); g.fill();
  }
  const share = l => { if (!on) return 1; let s = 0; for (const [id, w] of l.ids) if (on.has(id)) s += w; return s / l.w; };
  const lit = n => !on || n.in.some(share) || n.out.some(share);
  function wash(alpha) { const G = g.createLinearGradient(X0, 0, X1, 0); [0, .3, .55, .8, 1].forEach(t => G.addColorStop(t, css(hue(t), alpha))); return G; }
  function paint() {
    if (!M || !W) return;
    if (!ramp) colours();
    const p = FC.motion.moving() ? Math.min(1, (performance.now() - born) / 1100) : 1, e = 1 - Math.pow(1 - p, 3);
    g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 0, X0 + (X1 - X0 + 2 * BAR) * e, H); g.clip();
    g.fillStyle = wash(on ? .1 : links.length > 220 ? .3 : .42); links.forEach(l => band(l, 1));
    if (on) { g.fillStyle = wash(.72); links.forEach(l => { const f = share(l); if (f) band(l, f); }); }
    for (const n of nodes.values()) { if (!n.w) continue; g.fillStyle = css(hue(along(n.x)), lit(n) ? 1 : .25); g.beginPath(); g.roundRect(n.x, n.y, BAR, Math.max(n.h, 1.5), 3); g.fill(); }
    g.restore();
    if (p < 1) requestAnimationFrame(paint);
  }
  function seed() {
    const pool = links.filter(share), tot = pool.reduce((s, l) => s + l.w, 0) || 1, N = narrow.matches ? 90 : 200; dots = [];
    pool.forEach(l => { const k = Math.max(pool.length < 60 ? 1 : 0, Math.round(N * l.w / tot)), f = share(l); for (let i = 0; i < k; i++) dots.push({ l, t: Math.random(), v: .1 + Math.random() * .12, o: .5 + (Math.random() - .5) * .8 * f }); });
  }
  function tick(now) {
    raf = 0; if (!FC.motion.moving() || !seen || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (now - born > 800 && dots.length) {
      const r = box.getBoundingClientRect(), top = Math.max(0, -r.top - 20), end = Math.min(H, innerHeight - r.top + 20);
      d.clearRect(0, 0, W, H); d.lineCap = 'round'; d.lineWidth = on ? 2.4 : 1.8;
      dots.forEach(o => {
        o.t += o.v * dt; if (o.t > 1) o.t -= 1;
        const l = o.l, x0 = l.a.x + BAR, x1 = l.b.x, m = (x0 + x1) / 2, ya = l.ya + l.ha * o.o, yb = l.yb + l.hb * o.o;
        const at = t => { const u = 1 - t; return [u * u * u * x0 + 3 * u * t * m + t * t * t * x1, (u * u * u + 3 * u * u * t) * ya + (3 * u * t * t + t * t * t) * yb]; };
        const [x, y] = at(o.t); if (y < top || y > end) return;
        const [a, b] = at(Math.max(0, o.t - .035));
        d.strokeStyle = css(mix(hue(along(x)), ramp[3], .5), Math.min(1, Math.sin(o.t * Math.PI) * 1.8)); d.beginPath(); d.moveTo(a, b); d.lineTo(x, y); d.stroke();
      });
    }
    raf = requestAnimationFrame(tick);
  }
  function wake() { if (!FC.motion.moving()) d.clearRect(0, 0, W, H); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  function light(fn) {
    on = fn ? new Set(M.paths.map((p, i) => fn(p) ? i : -1).filter(i => i >= 0)) : null;
    if (on && !on.size) on = null;
    labels.classList.toggle('st-pick', !!on);
    for (const n of nodes.values()) if (n.el) n.el.classList.toggle('st-lit', !!on && lit(n));
    seed(); paint();
  }
  function mark(k) { labels.querySelectorAll('.st-n[aria-pressed]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); }
  function draw(m) {
    build(m); on = null; labels.classList.remove('st-pick'); place(true);
    /* one tab stop a column; arrows move inside it */
    m.cols.forEach((c, i) => labels.querySelectorAll('.st-n:not(span)[data-c="' + i + '"]').forEach((e, j) => { e.tabIndex = j ? -1 : 0; }));
    born = m.settled ? 0 : performance.now(); seed(); paint(); wake();
  }

  labels.addEventListener('click', e => { const n = e.target.closest('.st-n:not(span)'); if (n && opt.onpick) opt.onpick(n.dataset.k, e); });
  labels.addEventListener('pointerover', e => { const n = e.target.closest('.st-n'); if (n && e.pointerType === 'mouse' && opt.onhover) opt.onhover(n.dataset.k); });
  labels.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && opt.onhover) opt.onhover(null); });
  labels.addEventListener('focusin', e => { const n = e.target.closest('.st-n'); if (n && FC.input === 'kbd' && opt.onhover) opt.onhover(n.dataset.k); });
  labels.addEventListener('focusout', e => { if (FC.input === 'kbd' && !labels.contains(e.relatedTarget) && opt.onhover) opt.onhover(null); });
  box.addEventListener('click', e => {
    if (e.target.closest('.st-n') || !M || !opt.ontap) return;
    if (!M.mini) { opt.ontap(null); return; }
    const y = e.clientY - box.getBoundingClientRect().top, col = M.cols[1].nodes;
    opt.ontap(col.reduce((a, b) => Math.abs(b.y + b.h / 2 - y) < Math.abs(a.y + a.h / 2 - y) ? b : a).k);
  });
  labels.addEventListener('keydown', e => {
    const n = e.target.closest('.st-n'); if (!n) return;
    const c = +n.dataset.c, all = i => [...labels.querySelectorAll('.st-n:not(span)[data-c="' + i + '"]')], mine = all(c), at = mine.indexOf(n), node = nodes.get(n.dataset.k);
    let to = { ArrowDown: mine[at + 1], ArrowUp: mine[at - 1], Home: mine[0], End: mine[mine.length - 1] }[e.key];
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const step = e.key === 'ArrowRight' ? 1 : -1; let i = c + step;
      while (i >= 0 && i < M.cols.length && !all(i).length) i += step;
      const near = (step > 0 ? node.out.map(l => l.b) : node.in.map(l => l.a)).find(x => x.el && x.c === i);
      to = near ? near.el : all(i)[0];
    }
    if (!to) return;
    e.preventDefault(); all(+to.dataset.c).forEach(x => { x.tabIndex = -1; }); to.tabIndex = 0; to.focus();
  });

  let wide = 0; const ro = new ResizeObserver(() => { if (box.clientWidth === wide) return; wide = box.clientWidth; if (M) { place(false); born = 0; paint(); } });
  ro.observe(box);
  const io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) wake(); }); io.observe(box);
  const recolour = () => { ramp = null; paint(); };
  const mo = new MutationObserver(recolour); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  if (document.fonts) document.fonts.ready.then(() => { if (M) { place(false); paint(); } });
  const self = { draw, light, mark, wake, node: k => nodes.get(k) };
  live.add(self); FC.motion.sync();
  return self;
};
})();
