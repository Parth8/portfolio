// Flip: the portfolio reads like a magazine on Flipboard. Each part of the page is its own page. At the end of a page,
// keep going and the lower half lifts toward you; carry on and it folds over to bring in the next one, let go early and
// it settles back. Fingers drag the fold directly. Without JavaScript, with ?scroll in the address, or when printing,
// the page is one long scroll as before.

import { PAGES, initMenu } from './menu.js';

// a CSS cubic-bezier, for turns that start from rest
function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < x) lo = m; else hi = m; }
    return at(y1, y2, lo);
  };
}
const easeOut = x => 1 - (1 - x) ** 3;
const lift = bezier(0.5, 0.05, 0.2, 1);

// the element an address points at; a broken escape like "#%" is just no address
function target(hash) {
  try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; }
  catch { return null; }
}

// A page's own colours (see [data-tone] in base.css). Any part can repaint its page at any time with a page:tone event;
// the colours are kept inline on the page box (the .fp once the book is built, the section without it), so the copies
// used in a turn carry them.
const TONE_PROPS = ['--page-bg', '--page-ink', '--page-line', '--focus'];
let repaint = () => {}; // set once the book is built
function themeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--page-bg').trim();
  if (meta && bg) meta.content = bg;
}
addEventListener('page:tone', e => {
  const { id, bg, ink, line } = e.detail || {};
  const el = id && document.getElementById(id);
  if (!el) return;
  const box = el.closest('.fp') || el;
  const values = [bg, ink, line || (ink && `color-mix(in srgb, ${ink} 18%, transparent)`), ink];
  TONE_PROPS.forEach((p, i) => (values[i] ? box.style.setProperty(p, values[i]) : box.style.removeProperty(p)));
  repaint(box);
});

export function initFlip({ reduceMotion = false } = {}) {
  if (/[?&]scroll\b/.test(location.search)) { initMenu(); return null; }
  const root = document.documentElement;
  const first = document.getElementById('sec-hero');
  if (!first) return null;
  history.scrollRestoration = 'manual';

  /* ---------- build the pages: each listed section starts one, everything after it joins until the next ---------- */
  const starts = PAGES.map(([key]) => document.getElementById(key));
  const book = document.createElement('div');
  book.className = 'flipbook';
  first.before(book);
  const pages = [];
  let node = first, cur = null;
  while (node) {
    const next = node.nextElementSibling;
    if (node.tagName === 'SCRIPT') { node = next; continue; }
    const k = starts.indexOf(node);
    if (k >= 0) {
      cur = document.createElement('div');
      cur.className = 'fp';
      cur.dataset.page = k;
      cur.setAttribute('aria-label', PAGES[k][1]);
      cur.tabIndex = -1;
      pages.push(cur);
      book.append(cur);
    }
    cur.append(node);
    node = next;
  }
  pages.forEach((p, i) => {
    const body = document.createElement('div');
    body.className = 'fp-body';
    body.append(...p.childNodes);
    p.append(body);
    const lead = body.firstElementChild;
    if (lead?.dataset.tone) p.dataset.tone = lead.dataset.tone;
    // colours asked for before the book was built move up to the page
    TONE_PROPS.forEach(prop => {
      const v = lead?.style.getPropertyValue(prop);
      if (v) { p.style.setProperty(prop, v); lead.style.removeProperty(prop); }
    });
    p.append(foot(i));
  });

  // the foot of each page names the next one: a floating link on a desk, a bar with the receipt and "Say hi" on phones
  function foot(i) {
    const el = document.createElement('div'), next = pages[i + 1];
    el.className = 'fp-foot';
    el.innerHTML = `<button type="button" class="fp-proof" data-receipt-open aria-haspopup="dialog">Proof <span data-receipt-count></span></button>`;
    if (!next) { el.classList.add('end'); return el; }
    const name = PAGES[next.dataset.page][1];
    if (i + 1 < pages.length - 1) el.insertAdjacentHTML('beforeend', '<a class="fp-hi" href="#contact">Say hi</a>');
    el.insertAdjacentHTML('beforeend', `<button type="button" class="fp-next" aria-label="Next page: ${name}">${name} <span aria-hidden="true">↓</span></button>`);
    el.querySelector('.fp-next').addEventListener('click', () => go(i + 1));
    return el;
  }

  root.classList.add('flip');
  let index = 0;
  pages[0].classList.add('on');

  const pageOf = el => pages.findIndex(p => p.contains(el));
  const curPage = () => pages[index];
  const atBottom = p => p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
  const atTop = p => p.scrollTop <= 1;
  const blocked = () => ['door-open', 'rc-open', 'menu-open'].some(c => root.classList.contains(c)) || document.querySelector('dialog[open]');

  // does the page go on well past the fold?
  const more = p => p.classList.toggle('more', p.scrollHeight - p.clientHeight - p.scrollTop > 40);
  const grown = new ResizeObserver(() => more(curPage()));
  pages.forEach(p => { p.addEventListener('scroll', () => more(p), { passive: true }); grown.observe(p.firstElementChild); });

  // nav underline and colours follow whichever page is mostly showing
  let showing = 0;
  function paint(i = index) {
    showing = i;
    root.dataset.page = i;
    document.querySelectorAll('.nav-right a[href^="#"]').forEach(a => {
      if (pages[i].contains(target(a.getAttribute('href')))) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    const tone = pages[i].dataset.tone;
    if (tone) root.dataset.tone = tone; else delete root.dataset.tone;
    TONE_PROPS.forEach(p => {
      const v = pages[i].style.getPropertyValue(p);
      if (v) root.style.setProperty(p, v); else root.style.removeProperty(p);
    });
    themeColor();
    more(pages[i]);
  }
  repaint = box => { if (box === pages[showing]) paint(showing); };
  // the address follows the page, so Back, reload and shared links land where they should
  function address(how, hash) {
    if (how === 'push' && hash !== location.hash) history.pushState(null, '', hash);
    else if (how !== 'none') history.replaceState(null, '', hash);
  }

  /* ---------- the turn: one leaf that can be held at any angle, then finished or let go ---------- */
  // A copy of the page as it shows right now. Sections scrolled out of sight are stood in for by empty blocks of the
  // same height, which keeps the copy cheap.
  function snapshot(page) {
    const H = book.clientHeight, top = page.scrollTop;
    const c = page.cloneNode(false), canvases = [];
    const copy = el => {
      const twin = el.cloneNode(true);
      const from = el.matches('canvas') ? [el] : el.querySelectorAll('canvas'), to = twin.matches('canvas') ? [twin] : twin.querySelectorAll('canvas');
      from.forEach((cv, i) => canvases.push([cv, to[i]]));
      return twin;
    };
    for (const part of page.children) {
      if (!part.classList.contains('fp-body')) { c.append(copy(part)); continue; }
      const body = part.cloneNode(false);
      for (const sec of part.children) {
        if (sec.offsetTop < top + H && sec.offsetTop + sec.offsetHeight > top) { body.append(copy(sec)); continue; }
        const stub = sec.cloneNode(false);
        stub.style.cssText += `;flex:none;height:${sec.offsetHeight}px;min-height:0;overflow:hidden`;
        body.append(stub);
      }
      c.append(body);
    }
    c.classList.add('on', 'fp-clone');
    c.removeAttribute('tabindex');
    c.style.height = `${H}px`;
    return { el: c, canvases, top };
  }
  function half(snap, which) {
    const wrap = document.createElement('div');
    wrap.className = `fp-half ${which}`;
    snap.el.style.top = which === 'top' ? '0' : `${-book.clientHeight / 2}px`;
    wrap.append(snap.el);
    const shade = document.createElement('i');
    shade.className = 'fp-shade';
    wrap.append(shade);
    return [wrap, shade];
  }
  let turn = null; // the turn in progress, if any

  function begin(j) {
    if (turn || j < 0 || j >= pages.length || j === index) return null;
    const from = pages[index], to = pages[j], dir = j > index ? 1 : -1;
    to.classList.add('on', 'fp-snap');
    to.scrollTop = dir > 0 ? 0 : to.scrollHeight;
    dispatchEvent(new CustomEvent('flip:prepare', { detail: { page: to } }));
    const leaf = document.createElement('div');
    leaf.className = `fp-leaf ${dir > 0 ? 'lower' : 'upper'}`;
    leaf.inert = true;
    leaf.setAttribute('aria-hidden', 'true');
    const a = snapshot(from), b = snapshot(to);
    const [front, fs] = half(a, dir > 0 ? 'bottom' : 'top');
    const [back, bs] = half(b, dir > 0 ? 'top' : 'bottom');
    front.classList.add('front'); back.classList.add('back');
    leaf.append(front, back);
    const under = document.createElement('i');
    under.className = `fp-under ${dir > 0 ? 'lower' : 'upper'}`;
    book.append(under, leaf);
    for (const snap of [a, b]) {
      snap.el.scrollTop = snap.top;
      for (const [cv, twin] of snap.canvases) {
        try { twin.width = cv.width; twin.height = cv.height; twin.getContext('2d').drawImage(cv, 0, 0); } catch { /* a blank frame is fine */ }
      }
    }
    from.style.clipPath = dir > 0 ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)';
    to.style.clipPath = dir > 0 ? 'inset(50% 0 0 0)' : 'inset(0 0 50% 0)';
    root.classList.add('turning');
    const t = { j, dir, from, to, leaf, under, p: 0, anim: 0, done: false, shown: index };
    t.settled = new Promise(res => { t.release = res; });
    // p runs 0 to 1 as the leaf turns through 180 degrees; it darkens as it lifts away from the light
    t.set = p => {
      t.p = p;
      leaf.style.transform = `rotateX(${dir * 180 * p}deg)`;
      fs.style.opacity = Math.min(0.3, p * 0.6).toFixed(3);
      bs.style.opacity = (p < 0.5 ? 0.3 : Math.max(0, 0.3 - (p - 0.5) * 0.6)).toFixed(3);
      under.style.opacity = (0.22 * (1 - p)).toFixed(3);
      const shown = p > 0.5 ? j : index;
      if (shown !== t.shown) paint(t.shown = shown);
    };
    t.set(0);
    turn = t;
    return t;
  }
  function tween(t, target, ms, ease = easeOut) {
    return new Promise(done => {
      const from = t.p, t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / ms);
        t.set(from + (target - from) * ease(k));
        if (k < 1) t.anim = requestAnimationFrame(step); else done();
      };
      cancelAnimationFrame(t.anim);
      t.anim = requestAnimationFrame(step);
    });
  }
  function cleanup(t) {
    t.from.style.clipPath = ''; t.to.style.clipPath = '';
    t.leaf.remove(); t.under.remove();
    t.to.classList.remove('fp-snap');
    root.classList.remove('turning');
    turn = null;
    t.release();
  }
  // a turn from rest lifts slowly and lands with a touch of overshoot; a released wheel or finger is already moving
  async function finish(t, { focus = true, how = 'replace', fromRest = false } = {}) {
    if (t.done) return;
    t.done = true;
    if (fromRest) {
      await tween(t, 181.5 / 180, 670, lift);
      await tween(t, 1, 90);
    } else await tween(t, 1, 240 + 460 * (1 - t.p));
    t.from.classList.remove('on');
    cleanup(t);
    arrived(t.to, t.j, focus, how);
  }
  function arrived(page, j, focus, how) {
    index = j;
    paint();
    address(how, `#${PAGES[j][0]}`);
    if (focus) page.focus({ preventScroll: true });
    dispatchEvent(new CustomEvent('flip:change', { detail: { index, page } }));
  }
  async function letGo(t) {
    if (t.done) return;
    t.done = true;
    await tween(t, 0, 160 + 360 * t.p);
    t.to.classList.remove('on');
    cleanup(t);
    paint();
  }

  async function go(j, { instant = false, focus = true, how = 'push' } = {}) {
    if (turn) return;
    if (j < 0 || j >= pages.length || j === index) return;
    if (instant || reduceMotion) {
      const from = pages[index], to = pages[j];
      to.classList.add('on'); to.scrollTop = 0; from.classList.remove('on');
      if (reduceMotion && !instant) to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      arrived(to, j, focus, how);
      return;
    }
    const t = begin(j);
    if (t) await finish(t, { focus, how, fromRest: true });
  }

  // turn to the page holding `el`, then show it there. Parts with their own way of showing something
  // (a case tab, a project) take over by cancelling flip:reveal.
  async function show(el, j, instant, how) {
    while (turn) {
      if (!turn.done) letGo(turn);
      await turn.settled;
    }
    if (j !== index) await go(j, { instant, focus: false, how });
    else address(how, `#${PAGES[j][0]}`);
    if (j !== index) return;
    if (!dispatchEvent(new CustomEvent('flip:reveal', { detail: { id: el.id, el }, cancelable: true }))) return;
    const p = pages[j];
    if (p.querySelector('.fp-body').firstElementChild === el) p.scrollTop = 0;
    else p.scrollTop += el.getBoundingClientRect().top - (document.querySelector('.topnav')?.offsetHeight || 0);
  }
  function reveal(el, { instant = false, how = 'replace' } = {}) {
    const j = el ? pageOf(el) : -1;
    if (j < 0) return false;
    show(el, j, instant, how);
    return true;
  }

  /* ---------- wheel and trackpad: push past the end of a page and the leaf follows ---------- */
  // A push that starts at the end of a page turns it after a short pull. A scroll that only arrives at the end on its
  // way down (momentum included) lifts the leaf a little but needs a lot more to turn it, so reading to the bottom of
  // a page never throws you onto the next one by accident.
  // A page with less than 80px left to scroll counts as at its end: the same push shows the rest and lifts the leaf.
  // A notched wheel sends a few big steps far apart, so its pull is held longer.
  let lastWheel = 0, gesture = null, settle = 0, coasting = false;
  const PULL = 140, PULL_ARRIVING = 560, SHORT = 80;
  addEventListener('wheel', e => {
    if (blocked() || e.ctrlKey) return;
    if (e.target.closest?.('.receipt, .rc-sheet')) return;
    const p = curPage(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
    const now = e.timeStamp, gap = now - lastWheel, hold = Math.abs(dy) >= 100 ? 600 : 200;
    lastWheel = now;
    if (turn?.done) { e.preventDefault(); return; }
    // the trackpad momentum that turned the last page must not turn this one
    if (coasting && gap < 50) { e.preventDefault(); return; }
    coasting = false;
    const dir = dy > 0 ? 1 : -1;
    const atEnd = dir > 0 ? atBottom(p) : atTop(p), short = p.scrollHeight - p.clientHeight < SHORT;
    const edge = atEnd || short;
    // over the fixed nav or pager the wheel would scroll nothing: scroll the page under it
    if (!turn && (!book.contains(e.target) || (short && !atEnd))) p.scrollTop += dy;
    if (gap > hold || !gesture) gesture = { startedAtEdge: edge, pull: 0 };
    if (!edge && !turn) { gesture.startedAtEdge = false; return; }
    e.preventDefault();
    if (!turn) { if (!begin(index + dir)) return; gesture.pull = 0; }
    gesture.pull = Math.max(0, gesture.pull + (dir === turn.dir ? 1 : -1) * Math.abs(dy));
    const k = Math.min(1, gesture.pull / (gesture.startedAtEdge ? PULL : PULL_ARRIVING));
    turn.set(0.32 * (1 - (1 - k) ** 2));
    clearTimeout(settle);
    if (k >= 1) { finish(turn); gesture = null; coasting = true; return; }
    settle = setTimeout(() => { if (turn && !turn.done) letGo(turn); gesture = null; }, hold);
  }, { passive: false });

  /* ---------- touch: at the end of a page, the finger holds the fold ---------- */
  let touch = null;
  addEventListener('touchstart', e => {
    touch = null;
    if (blocked() || turn || e.touches.length !== 1) return;
    const p = curPage();
    touch = { y: e.touches[0].clientY, x: e.touches[0].clientX, bottom: atBottom(p), top: atTop(p), t: null, trail: [] };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!touch || e.touches.length !== 1) return;
    const y = e.touches[0].clientY, dy = y - touch.y, dx = e.touches[0].clientX - touch.x;
    touch.trail.push([performance.now(), y]); if (touch.trail.length > 5) touch.trail.shift();
    if (!touch.t) {
      if (Math.abs(dy) < 8 || Math.abs(dx) > Math.abs(dy)) return;
      const dir = dy < 0 ? 1 : -1;
      if (!(dir > 0 ? touch.bottom : touch.top)) { touch = null; return; }
      touch.t = begin(index + dir);
      if (!touch.t) { touch = null; return; }
      touch.y = y;
    }
    e.preventDefault();
    const span = book.clientHeight * 0.85;
    touch.t.set(Math.max(0, Math.min(0.98, (touch.t.dir > 0 ? touch.y - y : y - touch.y) / span)));
  }, { passive: false });
  addEventListener('touchend', () => {
    const t = touch?.t, L = touch?.trail || [];
    touch = null;
    if (!t) return;
    let v = 0;
    if (L.length > 1) { const [t0, y0] = L[0], [t1, y1] = L[L.length - 1]; v = ((y0 - y1) * t.dir) / Math.max(1, t1 - t0); }
    if (t.p > 0.3 || v > 0.4) finish(t); else letGo(t);
  });

  /* ---------- keys: at the end of a page, the keys that would scroll it turn it ---------- */
  addEventListener('keydown', e => {
    if (blocked() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable], [role="tab"], [role="slider"]')) return;
    const p = curPage(), k = e.key;
    const down = k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey && !e.target.closest?.('button, a'));
    const up = k === 'PageUp' || k === 'ArrowUp' || (k === ' ' && e.shiftKey);
    const how = 'replace';
    if (down && atBottom(p)) { e.preventDefault(); go(index + 1, { how }); }
    else if (up && atTop(p)) { e.preventDefault(); go(index - 1, { how }); }
    // focus is often on the body or the nav, where these keys would scroll nothing
    else if ((down || up) && !p.contains(document.activeElement)) {
      e.preventDefault();
      p.scrollBy({ top: (up ? -1 : 1) * (k.startsWith('Arrow') ? 60 : p.clientHeight * 0.85), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    else if (k === 'Home' && !e.target.closest?.('button, a')) { e.preventDefault(); go(0, { how }); }
    else if (k === 'End' && !e.target.closest?.('button, a')) { e.preventDefault(); go(pages.length - 1, { how }); }
  });

  /* ---------- in-page links and #addresses turn to the right page ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const el = a && target(a.getAttribute('href'));
    if (!el || !book.contains(el)) return;
    e.preventDefault();
    address('push', a.getAttribute('href'));
    reveal(el, { how: 'none' });
  });
  // Back, Forward and an edited address
  addEventListener('popstate', () => reveal(target(location.hash) || first, { how: 'none' }));
  const start = target(location.hash);
  if (start && start !== first) requestAnimationFrame(() => reveal(start, { instant: true, how: 'none' }));
  addEventListener('resize', () => { if (turn && !turn.done) letGo(turn); more(curPage()); });

  paint();
  const api = {
    get index() { return index; },
    get count() { return pages.length; },
    page: () => pages[index],
    pageOf,
    go,
    reveal,
  };
  initMenu({ flip: api });
  return api;
}
