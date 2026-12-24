/* Shared helpers: data loading, marks, CSV, toast, input-mode tracking (keyboard input never animates). */
(function () {
'use strict';
const FC = window.FC = {};
const $ = FC.$ = (s, r) => (r || document).querySelector(s);
FC.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
FC.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mk = k => '<svg class="mk" viewBox="0 0 24 24" aria-hidden="true"><use href="#m-' + k + '"/></svg>';
FC.MARK = { t: mk('t'), i: mk('i'), c: mk('c') };
FC.KIND = { t: 'Typology', i: 'Indicator', c: 'Control' };
FC.SEV = { low: 'Low', medium: 'Medium', high: 'High' };
FC.sig = s => s ? '<span class="sig" data-s="' + FC.esc(s) + '"><i aria-hidden="true"><b></b><b></b><b></b></i>' + FC.esc(FC.SEV[s] || s) + '<span class="sr"> signal strength</span></span>' : '';
/* counts are grouped (1,284), never shown raw; a missing count reads as 0, never NaN */
const NF = new Intl.NumberFormat('en-AU');
FC.num = n => NF.format(Number(n) || 0);
FC.kindOf = id => /^IND-/.test(id) ? 'i' : /^CTL-/.test(id) ? 'c' : 't';

/* input mode: 'kbd' after any key press, 'ptr' after a pointer press. Keyboard-driven changes are never animated. */
FC.input = 'ptr';
const setIn = m => { FC.input = m; document.documentElement.dataset.input = m; };
document.addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) setIn('kbd'); }, true);
document.addEventListener('pointerdown', () => setIn('ptr'), true);
/* true when motion should run at all (CSS reduces it to opacity-only fades under prefers-reduced-motion) */
FC.motionOK = () => document.documentElement.dataset.motion !== 'off' && FC.input !== 'kbd';

const cache = {};
FC.getJSON = path => cache[path] || (cache[path] = fetch(path + '?v=' + window.FC_V).then(r => {
  if (!r.ok) throw new Error(path + ' ' + r.status); return r.json();
}).catch(e => { delete cache[path]; throw e; }));
FC.fail = () => { const n = $('#nofetch'); if (n) n.hidden = false; const l = $('.loading'); if (l) l.remove(); };
FC.loadIndex = async function () {
  const d = await FC.getJSON('/data/index.json');
  if (!d.TM) {
    d.TM = {}; d.IM = {}; d.CM = {};
    d.T.forEach(t => d.TM[t.id] = t); d.I.forEach(i => d.IM[i.id] = i); d.C.forEach(c => d.CM[c.id] = c);
    d.indTyps = {}; d.ctlTyps = {}; d.ctlInds = {}; // ctlInds[cid][tid] = [iid]
    Object.keys(d.L).forEach(tid => d.L[tid].forEach(([iid, cs]) => {
      (d.indTyps[iid] = d.indTyps[iid] || []).push(tid);
      cs.forEach(c => {
        d.ctlTyps[c] = d.ctlTyps[c] || [];
        if (!d.ctlTyps[c].includes(tid)) d.ctlTyps[c].push(tid);
        d.ctlInds[c] = d.ctlInds[c] || {};
        (d.ctlInds[c][tid] = d.ctlInds[c][tid] || []).push(iid);
      });
    }));
  }
  return d;
};

/* CSV: UTF-8 BOM, CRLF, quoting; neutralises spreadsheet formulas. */
FC.csv = rows => '﻿' + rows.map(r => r.map(v => {
  let s = String(v == null ? '' : v);
  if (/^[=+@-]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}).join(',')).join('\r\n') + '\r\n';
FC.download = (name, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
/* toast; with act = { label, run, back } it carries one action button (for example Undo). A keyboard user is moved
   to the button and, when the toast closes, back to `back`. It stays up while hovered or focused. */
let tt, tback = null;
FC.toast = (msg, act) => {
  const t = $('#toast'); if (!t) return;
  clearTimeout(tt);
  t.textContent = msg; t.classList.toggle('act', !!act); t.inert = false; tback = act && act.back || null;
  const hide = () => {
    const had = t.contains(document.activeElement);
    t.classList.remove('on'); t.inert = true;
    if (had && tback && document.contains(tback)) tback.focus();
  };
  const wait = ms => { tt = setTimeout(() => { if (t.matches(':hover') || t.contains(document.activeElement)) wait(1500); else hide(); }, ms); };
  if (act) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = act.label;
    b.addEventListener('click', () => { clearTimeout(tt); hide(); act.run(); });
    t.appendChild(b);
  }
  t.classList.add('on');
  if (act && FC.input === 'kbd') t.querySelector('button').focus();
  wait(act ? 8000 : 2600);
};
FC.copy = async text => {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (_) {} ta.remove();
  }
  FC.toast('Link copied');
};
FC.tagCls = g => /unverified|untagged/.test(g) ? 'cite warn' : 'cite';

/* Entrance on first render of a set: a 200ms opacity fade (no rise: the linkage connectors are measured from the
   node boxes while it plays, and a transform would misplace them); delay = base + 30ms steps capped at 2 steps, so
   the whole sequence ends within 300ms. Skipped for keyboard-driven renders and data-motion=off. */
FC.enter = (els, base) => {
  if (!FC.motionOK()) return;
  els.forEach((el, k) => { el.style.animationDelay = (base + Math.min(k, 2) * 30) + 'ms'; el.classList.add('enter'); });
  setTimeout(() => els.forEach(el => { el.classList.remove('enter'); el.style.animationDelay = ''; }), 400);
};

/* about page: reveal the diagram once as it scrolls into view (CSS keeps it visible for keyboard, reduced or no motion) */
document.addEventListener('DOMContentLoaded', () => {
  const dia = $('#dia'); if (!dia) return;
  if (!('IntersectionObserver' in window) || !FC.motionOK()) { dia.classList.add('on'); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { dia.classList.add('on'); io.disconnect(); } }, { threshold: .1 });
  io.observe(dia);
});

/* sticky header: a hairline appears once content scrolls under it */
document.addEventListener('DOMContentLoaded', () => {
  const s = $('.stuck-sentinel'), top = $('.top');
  if (!s || !top || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(es => top.classList.toggle('stuck', !es[es.length - 1].isIntersecting)).observe(s);
});
})();

/* theme (colour scheme): Light by default. Light, Dark or System (follow the device) are kept on this browser under
   fc-theme; with nothing stored the site is light. boot.js in <head> applies it before first paint. */
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('theme'), pop = document.getElementById('themepop');
  if (!btn || !pop) return;
  const root = document.documentElement;
  const NAME = { system: 'System', light: 'Light', dark: 'Dark' };
  const COL = { light: '#f6f9fc', dark: '#0b1220' };
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { let s = null; try { s = localStorage.getItem('fc-theme'); } catch (e) {} return s === 'dark' || s === 'system' ? s : 'light'; };
  const sync = () => {
    const mode = saved();
    root.dataset.theme = mode;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content',
      mode === 'system' ? (/dark/.test(m.media) ? COL.dark : COL.light) : COL[mode]));
    btn.dataset.mode = mode;
    btn.querySelector('.theme-label').textContent = NAME[mode] + ' theme';
    pop.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === mode)));
  };
  const open = on => {
    pop.hidden = !on; btn.setAttribute('aria-expanded', String(on));
    if (on) (pop.querySelector('[aria-pressed="true"]') || pop.querySelector('button')).focus({ preventScroll: true });
  };
  sync();
  btn.addEventListener('click', () => open(pop.hidden));
  pop.addEventListener('click', e => {
    const b = e.target.closest('button[data-set]'); if (!b) return;
    try { localStorage.setItem('fc-theme', b.dataset.set); } catch (err) {}
    sync(); open(false); btn.focus({ preventScroll: true });
  });
  pop.addEventListener('keydown', e => {
    const bs = Array.from(pop.querySelectorAll('button')), i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); }
  });
  document.addEventListener('click', e => { if (!pop.hidden && !btn.parentNode.contains(e.target)) open(false); });
  document.addEventListener('focusin', e => { if (!pop.hidden && !btn.parentNode.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { open(false); btn.focus(); } });
  if (mq.addEventListener) mq.addEventListener('change', sync);
  window.addEventListener('storage', e => { if (e.key === 'fc-theme') sync(); });
});

/* small-screen menu */
(() => {
  const top = document.querySelector('.top'), b = top && top.querySelector('.menu');
  if (!b) return;
  const set = open => { top.classList.toggle('menu-open', open); b.setAttribute('aria-expanded', open); };
  b.addEventListener('click', () => {
    const open = !top.classList.contains('menu-open');
    set(open);
    /* Forward Tab from the menu button used to skip the links, because the nav sits before the button in the DOM. */
    if (open) { const first = top.querySelector('nav a'); if (first) first.focus(); }
  });
  document.addEventListener('click', e => { if (!top.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('menu-open')) { set(false); b.focus(); } });
  matchMedia('(min-width:761px)').addEventListener('change', e => { if (e.matches) set(false); });
})();
