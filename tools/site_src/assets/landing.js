/* Landing page: the preview diagram, and sections that fade in once. The page reads in full without this file. */
(() => {
const d = document, NS = 'http://www.w3.org/2000/svg';
const $ = s => d.querySelector(s), all = s => [...d.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(width>=840px)');

function diagram() {
  const stage = $('#stage'), svg = $('#threads'), hub = $('#hub'), ei = $('#endI'), ec = $('#endC');
  const tabs = all('#tabs [role=tab]');
  let cur = { i: +tabs[0].dataset.i, c: +tabs[0].dataset.c };
  const make = (tag, attrs) => {
    const e = d.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  /* k: 'i' for the indicator side, 'c' for the control side */
  function side(k, n) {
    const W = stage.clientWidth, H = stage.clientHeight, ind = k === 'i', dots = [];
    const hx = hub.offsetLeft, hy = hub.offsetTop, hw = hub.offsetWidth, hh = hub.offsetHeight;
    for (let j = 0; j < n; j++) {
      const t = n > 1 ? j / (n - 1) : .5, bend = (2 * t - 1) ** 2;
      let x, y, path;
      if (wide.matches) {
        y = 12 + t * (H - 24);
        x = ind ? ei.offsetLeft + ei.offsetWidth + 24 + bend * 40 : ec.offsetLeft - 24 - bend * 40;
        const ex = ind ? hx : hx + hw, ey = hy + hh / 2, mx = (x + ex) / 2;
        path = `M${x} ${y} C${mx} ${y} ${mx} ${ey} ${ex} ${ey}`;
      } else {
        x = 8 + t * (W - 16);
        y = ind ? ei.offsetTop + ei.offsetHeight + 24 : ec.offsetTop - 24;
        const ex = hx + hw / 2, ey = ind ? hy : hy + hh, my = (y + ey) / 2;
        path = `M${x} ${y} C${x} ${my} ${ex} ${my} ${ex} ${ey}`;
      }
      svg.append(make('path', { d: path, class: ind ? 'l-ti' : 'l-tc' }));
      dots.push(make('circle', { cx: x, cy: y, r: wide.matches ? 5 : 4, class: ind ? 'l-ni' : 'l-nc' }));
    }
    svg.append(...dots);
  }
  function draw() {
    svg.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
    svg.textContent = '';
    side('i', cur.i);
    side('c', cur.c);
  }
  function choose(tab, focus) {
    tabs.forEach(t => { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1; });
    if (focus) tab.focus();
    stage.setAttribute('aria-labelledby', tab.id);
    cur = { i: +tab.dataset.i, c: +tab.dataset.c };
    $('#hubName').textContent = tab.textContent;
    $('#numI').textContent = cur.i;
    $('#numC').textContent = cur.c;
    draw();
    for (const e of [svg, $('#hubName'), $('#numI'), $('#numC')]) {
      e.classList.remove('l-new'); void e.getBoundingClientRect(); e.classList.add('l-new');
    }
    d.dispatchEvent(new CustomEvent('fc-preview', { detail: cur }));
  }
  tabs.forEach((tab, n) => {
    tab.addEventListener('click', () => choose(tab));
    tab.addEventListener('keydown', e => {
      const to = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      choose(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  draw();
  new ResizeObserver(draw).observe(stage);
  d.fonts?.ready.then(draw);
}

function reveals() {
  const io = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('l-in');
    e.target.classList.remove('l-wait');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -6% 0px' });
  /* only what is still below the screen waits, so nothing already in view blinks */
  all('[data-reveal]').filter(e => e.getBoundingClientRect().top > innerHeight).forEach(e => { e.classList.add('l-wait'); io.observe(e); });
}

diagram();
reveals();
})();
