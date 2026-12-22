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
watch('.xp-row', { threshold: 0.2, once: true, cls: 'lit' });

// every highlight prints a receipt line once its top passes ~70% of the viewport
// (cases print when the reel shows them, see below)
if (receipt) {
  const printer = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { receipt.print(e.target); printer.unobserve(e.target); }
  }, { rootMargin: '0px 0px -30% 0px' });
  document.querySelectorAll('[data-r]:not(.case)').forEach(el => printer.observe(el));
}

/* ---------- nav: mark the page you are on ---------- */
const navLinks = [...document.querySelectorAll('.nav-right a[href^="#"]')];
addEventListener('flip:change', e => navLinks.forEach(a => {
  const on = e.detail.page.contains(document.querySelector(a.getAttribute('href')));
  if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}));

/* ---------- impact: numbers wait in outline; a bead runs the cable and inks each one as it passes ---------- */
const stage = document.querySelector('.bn-stage');
if (stage && !reduceMotion) {
  stage.classList.add('armed');
  const bead = stage.querySelector('.bn-bead');
  const nums = [...stage.querySelectorAll('.bn-cell')];
  const run = () => {
    const svg = [...stage.querySelectorAll('.bn-cable')].find(s => s.getBoundingClientRect().width);
    if (!svg) return false;
    const path = svg.querySelector('path'), len = path.getTotalLength(), box = svg.viewBox.baseVal;
    const sr = svg.getBoundingClientRect(), st = stage.getBoundingClientRect();
    const at = l => { const p = path.getPointAtLength(l); return [sr.left - st.left + p.x / box.width * sr.width, sr.top - st.top + p.y / box.height * sr.height]; };
    const tall = svg.classList.contains('tall');
    const pts = Array.from({ length: 241 }, (_, i) => at(len * i / 240));
    // where along the cable each number hangs
    const queue = nums.map(cell => {
      const x = cell.offsetLeft + cell.clientWidth * 0.3, y = cell.offsetTop + (tall ? 30 : -14);
      let best = 0, d = Infinity;
      pts.forEach(([px, py], i) => { const dd = tall ? Math.abs(py - y) : Math.hypot(px - x, py - y); if (dd < d) { d = dd; best = i; } });
      return { cell, l: len * best / 240 };
    }).sort((a, b) => a.l - b.l);
    const t0 = performance.now();
    const step = now => {
      const l = Math.min(1, (now - t0) / 1900) * len;
      const [x, y] = at(l);
      bead.style.transform = `translate(${x}px,${y}px)`;
      bead.style.opacity = l < len ? 1 : 0;
      while (queue.length && queue[0].l <= l) queue.shift().cell.classList.add('lit');
      if (l < len) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return true;
  };
  let ran = false;
  const start = () => { if (!ran) ran = run(); };
  if (flip) {
    addEventListener('flip:change', e => { if (e.detail.page.contains(stage)) start(); });
  } else {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { start(); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(stage);
  }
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
    const page = flip?.page(), top = (narrow.matches ? strip : reel).getBoundingClientRect().top - navH() - 8;
    if (page) page.scrollTo({ top: page.scrollTop + top, behavior });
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

  // phones clamp the long description; this opens it
  panels.forEach(p => {
    const desc = p.querySelector('.case-desc');
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'case-more', textContent: '+ more' });
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const on = desc.classList.toggle('open');
      btn.setAttribute('aria-expanded', on);
      btn.textContent = on ? '− less' : '+ more';
    });
    desc.after(btn);
  });

  layout();
}

/* ---------- journey: two bullets per product until asked ---------- */
document.querySelectorAll('.xp-row').forEach(row => {
  const extra = [...row.querySelectorAll('.xp-pts')].reduce((n, ul) => n + Math.max(0, ul.children.length - 2), 0);
  if (!extra) return;
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'xp-more', textContent: `+ ${extra} more` });
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', () => {
    const on = row.classList.toggle('open');
    btn.setAttribute('aria-expanded', on);
    btn.textContent = on ? '− Show less' : `+ ${extra} more`;
  });
  row.querySelector('.xp-right').append(btn);
});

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
