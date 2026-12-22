// Portfolio interactions. No build step: loaded as a native ES module.
// Everything here is progressive enhancement: the page reads fine without it.

import { initReceipt } from './receipt.js';
import { initCursor } from './cursor.js';
import { initDoor } from './door.js';
import { initFlip } from './flip.js';

const root = document.documentElement;
root.classList.add('js');

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const behavior = reduceMotion ? 'auto' : 'smooth';
const navH = () => document.querySelector('.topnav')?.offsetHeight || 0;

/* ---------- the hero makes its entrance once; coming back to it must not show blank type ---------- */
let heroArmed = false;
const heroDone = () => { if (!heroArmed) { heroArmed = true; setTimeout(() => root.classList.add('hero-done'), 2600); } };
addEventListener('door:open', heroDone);
addEventListener('flip:change', e => { if (e.detail.index) root.classList.add('hero-done'); });

initDoor({ reduceMotion });
if (!root.classList.contains('door-open')) heroDone();
const flip = initFlip({ reduceMotion });

initCursor('a,button,[role="tab"],.sw-item,.ph-figure,.boss-sticker,.aw-item');

let receipt = null;
try {
  receipt = initReceipt({ reduceMotion, onJump: id => flip ? flip.reveal(document.getElementById(id)) : false });
} catch (err) { console.warn('receipt', err); }

/* ---------- intersection helper ---------- */
function watch(selector, { threshold = 0.15, once = false, cls = 'in-view', onEnter } = {}) {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add(cls);
        onEnter?.(e.target);
        if (once) io.unobserve(e.target);
      } else if (!once) e.target.classList.remove(cls);
    }
  }, { threshold });
  document.querySelectorAll(selector).forEach(el => io.observe(el));
}

watch('#contact', { threshold: 0.25, onEnter: () => receipt?.approve?.() });
watch('.project', { threshold: 0.15 });
watch('.aw-line', { threshold: 0.2, once: true });
watch('.xp-row', { threshold: 0, once: true, cls: 'lit' });

// every highlight prints a receipt line once its top passes ~70% of the viewport
// (cases print when the reel shows them, see below)
if (receipt) {
  const printer = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { receipt.print(e.target); printer.unobserve(e.target); }
  }, { rootMargin: '0px 0px -30% 0px' });
  document.querySelectorAll('[data-r]:not(.case)').forEach(el => printer.observe(el));
}

/* ---------- impact: one cable through a bead above each number; it draws in, inking them, and plucks when pointed at ---------- */
const stage = document.querySelector('.bn-stage');
const path = stage?.querySelector('.bn-cable path');
if (path) {
  const svg = path.ownerSVGElement, cells = [...stage.querySelectorAll('.bn-cell')];
  const [c1, c2, c3, c4] = cells;
  const dots = new Map(cells.map(cell => [cell, svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'circle'))]));
  const narrow = matchMedia('(max-width:900px)');
  let pts = [], at = new Map(), total = 0, pluck = null, frame = 0;

  // a smooth line through the points, sampled finely enough to bend
  const spline = p => p.slice(0, -1).flatMap((b, i) => {
    const a = p[i - 1] || b, c = p[i + 1], d = p[i + 2] || c;
    return Array.from({ length: 32 }, (_, k) => {
      const t = k / 32;
      return [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
    });
  });
  function paint(now = 0) {
    const age = pluck ? (now - pluck.t0) / 1000 : 1;
    const wave = age < 0.7 ? 24 * Math.exp(-age / 0.2) * Math.sin(age * 2 * Math.PI * 7) : 0;
    const bend = l => (wave ? wave * Math.exp(-(((l - pluck.l) / 110) ** 2)) : 0);
    path.setAttribute('d', 'M' + pts.map(([x, y, l]) => `${x.toFixed(1)} ${(y + bend(l)).toFixed(1)}`).join('L'));
    for (const [cell, dot] of dots) {
      const [x, y, l] = at.get(cell);
      dot.setAttribute('r', 11);
      dot.setAttribute('cx', x); dot.setAttribute('cy', y + bend(l));
    }
    frame = wave || age < 0.7 ? requestAnimationFrame(paint) : 0;
  }
  function lay() {
    const W = stage.clientWidth;
    if (!W) return;
    const tall = narrow.matches;
    const bead = cell => (tall ? [24, cell.offsetTop + 34] : [cell.offsetLeft + 28, cell.offsetTop + 10]);
    const [a, b, c, d] = [c1, c2, c3, c4].map(bead);
    const ways = tall
      ? [[24, 10], a, [32, (a[1] + b[1]) / 2], b, [16, (b[1] + c[1]) / 2], c, [32, (c[1] + d[1]) / 2], d, [24, stage.clientHeight + 40]]
      : [[-60, a[1] + 60], a, [(a[0] + b[0]) / 2, a[1] - 6], b, [W + 50, b[1] + 50], [W + 50, d[1] - 50], d, [(c[0] + d[0]) / 2, d[1] + 8], c, [-60, c[1] + 70]];
    let len = 0;
    pts = spline(ways).map((p, i, all) => {
      if (i) len += Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]);
      return [p[0], p[1], len];
    });
    total = len;
    at = new Map((tall ? [c1, c2, c3, c4] : [c1, c2, c4, c3]).map((cell, i) => {
      const [x, y] = bead(cell);
      return [cell, pts.reduce((best, p) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(best[0] - x, best[1] - y) ? p : best))];
    }));
    paint(performance.now());
  }
  new ResizeObserver(lay).observe(stage);
  document.fonts?.ready.then(lay);

  if (!reduceMotion) {
    cells.forEach(cell => {
      const strike = () => {
        if (!at.has(cell)) return;
        pluck = { l: at.get(cell)[2], t0: performance.now() };
        if (!frame) frame = requestAnimationFrame(paint);
      };
      cell.addEventListener('pointerenter', strike);
      cell.addEventListener('focus', strike);
    });
    stage.classList.add('armed');
    path.style.strokeDasharray = 1;
    path.style.strokeDashoffset = 1;
    let ran = false;
    const start = () => {
      if (ran) return;
      lay();
      if (!total) return;
      ran = true;
      const t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / 1500);
        path.style.strokeDashoffset = 1 - k;
        for (const [cell, p] of at) if (p[2] <= k * total) cell.classList.add('lit');
        if (k < 1) requestAnimationFrame(step);
        else path.style.strokeDasharray = path.style.strokeDashoffset = '';
      };
      requestAnimationFrame(step);
    };
    if (flip) {
      addEventListener('flip:change', e => { if (e.detail.page.contains(stage)) start(); });
      if (flip.page().contains(stage)) start();
    } else {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { start(); io.disconnect(); } }, { threshold: 0.3 });
      io.observe(stage);
    }
  }
  addEventListener('flip:prepare', e => { if (e.detail.page.contains(stage)) lay(); });
}

/* ---------- say hi: once you are plugged in, the HELLO behind eases to a stop with one word centred ---------- */
const hi = document.getElementById('contact'), marquee = hi?.querySelector('.cta-bg');
if (marquee) {
  let held = false;
  const hold = () => {
    const text = marquee.firstChild, width = hi.clientWidth;
    if (!width || !text) return;
    const from = getComputedStyle(marquee).transform;
    const now = new DOMMatrix(from);
    const mid = hi.getBoundingClientRect().left + width / 2;
    // how far each inner HELLO is from the centre; prefer one the marquee is still travelling towards
    const gaps = [...text.textContent.matchAll(/HELLO/g)].slice(1, 4).map(m => {
      const r = document.createRange();
      r.setStart(text, m.index); r.setEnd(text, m.index + 5);
      const b = r.getBoundingClientRect();
      return mid - (b.left + b.right) / 2;
    });
    const ahead = gaps.filter(g => g <= 0);
    now.e += ahead.length ? Math.max(...ahead) : Math.min(...gaps);
    held = true;
    marquee.style.animation = 'none';
    marquee.style.transform = now.toString();
    if (!reduceMotion) marquee.animate([{ transform: from }, { transform: now.toString() }], { duration: 1200, easing: 'cubic-bezier(.2,.6,.3,1)' });
  };
  new MutationObserver(() => {
    const on = hi.classList.contains('patched');
    if (on === held) return;
    if (on) hold();
    else { held = false; marquee.style.animation = marquee.style.transform = ''; }
  }).observe(hi, { attributes: true, attributeFilter: ['class'] });
  // plugged in before this page had a size: measure when it turns up
  addEventListener('flip:change', e => { if (e.detail.page.contains(hi) && !held && hi.classList.contains('patched')) hold(); });
}

/* ---------- case reel: tabs on a desk, a swipeable row on phones ---------- */
const reel = document.getElementById('caseReel');
if (reel) {
  const strip = reel.querySelector('.case-panels');
  const tabs = [...reel.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const narrow = matchMedia('(max-width:900px)');
  let active = -1;

  const onScreen = () => { const r = reel.getBoundingClientRect(); return r.width && r.top < innerHeight * 0.7 && r.bottom > innerHeight * 0.3; };

  const activate = (i, focus = false) => {
    if (i !== active) {
      active = i;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
      panels.forEach((p, j) => { p.classList.toggle('is-active', i === j); p.inert = !narrow.matches && i !== j; });
      dispatchEvent(new CustomEvent('case:change', { detail: { index: i, tab: tabs[i] } }));
    }
    if (onScreen()) receipt?.print(panels[i]);
    if (focus) tabs[i].focus({ preventScroll: true });
  };

  const goTo = (i, focus = false) => {
    if (narrow.matches) strip.scrollTo({ left: panels[i].offsetLeft - parseFloat(getComputedStyle(strip).paddingLeft), behavior });
    activate(i, focus);
  };

  const layout = () => {
    reel.classList.toggle('is-carousel', narrow.matches);
    reel.classList.toggle('is-tabs', !narrow.matches);
    const keep = Math.max(active, 0);
    active = -1;
    goTo(keep);
  };

  strip.addEventListener('scroll', () => {
    if (!narrow.matches) return;
    const step = panels[1].offsetLeft - panels[0].offsetLeft;
    if (step) activate(Math.max(0, Math.min(tabs.length - 1, Math.round(strip.scrollLeft / step))));
  }, { passive: true });

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => goTo(i));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const to = k ? (i + k + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (to >= 0) { e.preventDefault(); goTo(to, true); }
    });
  });

  // a link to one case: pick its tab, then bring the reel into view
  const open = id => {
    const i = panels.findIndex(p => p.id === id);
    if (i < 0) return false;
    goTo(i);
    // in tab mode the whole page is the view: show it from the top, title and all
    const page = flip?.page(), top = (narrow.matches ? strip : reel).getBoundingClientRect().top - navH() - 8;
    if (page) page.scrollTo({ top: narrow.matches ? page.scrollTop + top : 0, behavior });
    else scrollTo({ top: scrollY + top, behavior });
    return true;
  };
  addEventListener('flip:reveal', e => { if (open(e.detail.id)) e.preventDefault(); });
  if (!flip) {
    addEventListener('hashchange', () => open(location.hash.slice(1)));
    if (location.hash.startsWith('#case-')) requestAnimationFrame(() => open(location.hash.slice(1)));
  }

  // a page that was hidden had no size: measure the reel again when its page turns up
  addEventListener('flip:change', e => { if (e.detail.page.contains(reel)) layout(); });
  narrow.addEventListener('change', layout);

  // every case can be played: a short game that puts you in the decision
  reel.addEventListener('click', e => {
    const b = e.target.closest('[data-game]');
    if (b) import('./games.js').then(m => m.openGame(b.dataset.game, b)).catch(err => console.warn('games', err));
  });

  layout();
}

/* ---------- journey: an accordion on the cable, one role open at a time ---------- */
const rows = [...document.querySelectorAll('.xp-row')];
function openRow(row, on = true) {
  for (const r of rows) {
    const is = on && r === row;
    r.classList.toggle('open', is);
    r.querySelector('.xp-sum').setAttribute('aria-expanded', is);
  }
}
rows.forEach(row => row.querySelector('.xp-sum').addEventListener('click', e => {
  const btn = e.currentTarget, t0 = performance.now();
  openRow(row, !row.classList.contains('open'));
  // a taller row closing above must not carry this one off the top
  const hold = t => {
    const gap = btn.getBoundingClientRect().top - navH() - 8;
    if (flip && gap < 0) flip.page().scrollTop += gap;
    if (t - t0 < 420) requestAnimationFrame(hold);
  };
  requestAnimationFrame(hold);
}));
if (rows.length) {
  // a link to one role opens it at once, so the page scrolls to where it will really be
  const jump = id => {
    const row = rows.find(r => r.id === id);
    if (!row) return;
    rows.forEach(r => r.classList.add('jump'));
    openRow(row);
    row.offsetHeight;
    requestAnimationFrame(() => rows.forEach(r => r.classList.remove('jump')));
  };
  openRow(rows[0]);
  addEventListener('flip:reveal', e => jump(e.detail.id));
  if (!flip) addEventListener('hashchange', () => jump(location.hash.slice(1)));
  jump(location.hash.slice(1));
}

/* ---------- marquee: duplicate the strip once for a seamless loop ---------- */
document.querySelectorAll('.sw-marquee').forEach(m => {
  [...m.children].forEach(c => {
    const copy = c.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    m.append(copy);
  });
});

const originalTitle = document.title;
document.addEventListener('visibilitychange', () => {
  document.title = document.hidden ? 'Parth is still here' : originalTitle;
});

/* ---------- the other parts of the page load on their own, so one failing never takes the rest down ---------- */
const part = (file, fn, opts) => import(file).then(m => m[fn](opts)).catch(err => console.warn(fn, err));
part('./patch.js', 'initPatch', { reduceMotion, flip, receipt });
part('./ask.js', 'initAsk', { flip, reduceMotion });
part('./built.js', 'initBuilt', { flip, reduceMotion });
part('./scenes.js', 'initScenes', { flip, reduceMotion });
