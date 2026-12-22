// Flip: the portfolio reads like a magazine on Flipboard. Each part of the page is its own page. At the end of a page,
// keep going and the lower half lifts toward you; carry on and it folds over to bring in the next one, let go early and
// it settles back. Fingers drag the fold directly. Without JavaScript, with ?scroll in the address, or when printing,
// the page is one long scroll as before.

const PAGES = [
  ['sec-hero', 'Hello'],
  ['sec-numbers', 'Impact'],
  ['sec-work', 'Work'],
  ['sec-experience', 'Journey'],
  ['sec-skills', 'Ask'],
  ['sec-built', 'Built'],
  ['sec-writings', 'Thinking'],
  ['contact', 'Say hi'],
];

// the element an address points at; a broken escape like "#%" is just no address
function target(hash) {
  try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; }
  catch { return null; }
}

export function initFlip({ reduceMotion = false } = {}) {
  if (/[?&]scroll\b/.test(location.search)) return null;
  const root = document.documentElement;
  const first = document.getElementById('sec-hero');
  if (!first) return null;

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
    const tone = body.firstElementChild?.dataset.tone;
    if (tone) p.dataset.tone = tone;
    p.append(foot(i));
  });

  // the foot of each page names the next one, like a magazine's running foot; on phones it also holds the receipt and "Say hi"
  function foot(i) {
    const el = document.createElement('div'), next = pages[i + 1];
    el.className = 'fp-foot';
    el.innerHTML = `<button type="button" class="fp-proof" data-receipt-open aria-haspopup="dialog">proof <span data-receipt-count></span></button>`;
    if (!next) { el.classList.add('end'); return el; }
    const name = PAGES[next.dataset.page][1];
    if (i + 1 < pages.length - 1) el.insertAdjacentHTML('beforeend', '<a class="fp-hi" href="#contact">Say hi</a>');
    el.insertAdjacentHTML('beforeend', `<button type="button" class="fp-next" aria-label="Next page: ${name}"><span class="fpn-k">${String(i + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}</span><span class="fpn-to">${name} <span aria-hidden="true">↓</span></span></button>`);
    el.querySelector('.fp-next').addEventListener('click', () => go(i + 1));
    return el;
  }

  const pager = document.createElement('nav');
  pager.className = 'pager';
  pager.setAttribute('aria-label', 'Pages');
  pager.innerHTML = `<button type="button" class="pg-b" data-d="-1" aria-label="Previous page">↑</button>
    ${pages.map((p, i) => `<button type="button" class="pg-dot" data-i="${i}"><span>${PAGES[p.dataset.page][1]}</span></button>`).join('')}
    <button type="button" class="pg-b" data-d="1" aria-label="Next page">↓</button>`;
  document.body.append(pager);
  const dots = [...pager.querySelectorAll('.pg-dot')];
  pager.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) go(b.dataset.d ? index + +b.dataset.d : +b.dataset.i);
  });

  root.classList.add('flip');
  let index = 0;
  pages[0].classList.add('on');

  const pageOf = el => pages.findIndex(p => p.contains(el));
  const curPage = () => pages[index];
  const atBottom = p => p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
  const atTop = p => p.scrollTop <= 1;
  const blocked = () => root.classList.contains('door-open') || root.classList.contains('rc-open') || document.querySelector('dialog[open]');

  function paint() {
    dots.forEach((d, i) => (i === index ? d.setAttribute('aria-current', 'page') : d.removeAttribute('aria-current')));
    pager.classList.toggle('first', index === 0);
    pager.classList.toggle('last', index === pages.length - 1);
    root.dataset.page = index;
    // the nav takes its colour from the page under it
    const tone = pages[index].dataset.tone;
    if (tone) root.dataset.tone = tone; else delete root.dataset.tone;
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
    const t = { j, dir, from, to, leaf, under, p: 0, anim: 0, done: false };
    t.settled = new Promise(res => { t.release = res; });
    // p runs 0 to 1 as the leaf turns through 180 degrees; it darkens as it lifts away from the light
    t.set = p => {
      t.p = p;
      leaf.style.transform = `rotateX(${dir * 180 * p}deg)`;
      fs.style.opacity = Math.min(0.3, p * 0.6).toFixed(3);
      bs.style.opacity = (p < 0.5 ? 0.3 : Math.max(0, 0.3 - (p - 0.5) * 0.6)).toFixed(3);
      under.style.opacity = (0.22 * (1 - p)).toFixed(3);
    };
    t.set(0);
    turn = t;
    return t;
  }
  function tween(t, target, ms) {
    return new Promise(done => {
      const from = t.p, t0 = performance.now();
      const ease = x => 1 - (1 - x) ** 3;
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
  async function finish(t, { focus = true } = {}) {
    if (t.done) return;
    t.done = true;
    await tween(t, 1, 240 + 460 * (1 - t.p));
    t.from.classList.remove('on');
    cleanup(t);
    arrived(t.to, t.j, focus);
  }
  function arrived(page, j, focus) {
    index = j;
    paint();
    if (focus) page.focus({ preventScroll: true });
    dispatchEvent(new CustomEvent('flip:change', { detail: { index, page } }));
  }
  async function letGo(t) {
    if (t.done) return;
    t.done = true;
    await tween(t, 0, 160 + 360 * t.p);
    t.to.classList.remove('on');
    cleanup(t);
  }

  async function go(j, { instant = false, focus = true } = {}) {
    if (turn) return;
    if (j < 0 || j >= pages.length || j === index) return;
    if (instant || reduceMotion) {
      const from = pages[index], to = pages[j];
      to.classList.add('on'); to.scrollTop = 0; from.classList.remove('on');
      if (reduceMotion && !instant) to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      arrived(to, j, focus);
      return;
    }
    const t = begin(j);
    if (t) await finish(t, { focus });
  }

  // turn to the page holding `el`, then show it there. Parts with their own way of showing something
  // (a case tab, a project) take over by cancelling flip:reveal.
  async function show(el, j, instant) {
    while (turn) {
      if (!turn.done) letGo(turn);
      await turn.settled;
    }
    if (j !== index) await go(j, { instant, focus: false });
    if (j !== index) return;
    if (!dispatchEvent(new CustomEvent('flip:reveal', { detail: { id: el.id, el }, cancelable: true }))) return;
    const p = pages[j];
    if (p.querySelector('.fp-body').firstElementChild === el) p.scrollTop = 0;
    else p.scrollTop += el.getBoundingClientRect().top - (document.querySelector('.topnav')?.offsetHeight || 0);
  }
  function reveal(el, { instant = false } = {}) {
    const j = el ? pageOf(el) : -1;
    if (j < 0) return false;
    show(el, j, instant);
    return true;
  }

  /* ---------- wheel and trackpad: push past the end of a page and the leaf follows ---------- */
  // A push that starts at the end of a page turns it after a short pull. A scroll that only arrives at the end on its
  // way down (momentum included) lifts the leaf a little but needs a lot more to turn it, so reading to the bottom of
  // a page never throws you onto the next one by accident.
  let lastWheel = 0, gesture = null, settle = 0;
  const PULL = 140, PULL_ARRIVING = 560;
  addEventListener('wheel', e => {
    if (blocked() || e.ctrlKey) return;
    if (e.target.closest?.('.receipt, .rc-sheet')) return;
    const p = curPage(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
    const now = performance.now(), fresh = now - lastWheel > 200;
    lastWheel = now;
    if (turn?.done) { e.preventDefault(); return; }
    // over the fixed nav or pager the wheel would scroll nothing: scroll the page under it
    if (!book.contains(e.target) && !turn) p.scrollTop += dy;
    const dir = dy > 0 ? 1 : -1;
    const edge = dir > 0 ? atBottom(p) : atTop(p);
    if (fresh || !gesture) gesture = { dir, startedAtEdge: edge, pull: 0 };
    if (!edge && !turn) { gesture.startedAtEdge = false; return; }
    e.preventDefault();
    if (!turn) { if (!begin(index + dir)) return; gesture.dir = dir; gesture.pull = 0; }
    gesture.pull = Math.max(0, gesture.pull + (dir === turn.dir ? 1 : -1) * Math.abs(dy));
    const k = Math.min(1, gesture.pull / (gesture.startedAtEdge ? PULL : PULL_ARRIVING));
    turn.set(0.32 * (1 - (1 - k) ** 2));
    clearTimeout(settle);
    if (k >= 1) { finish(turn); gesture = null; return; }
    settle = setTimeout(() => { if (turn && !turn.done) letGo(turn); gesture = null; }, 200);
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
    if (down && atBottom(p)) { e.preventDefault(); go(index + 1); }
    else if (up && atTop(p)) { e.preventDefault(); go(index - 1); }
    else if (k === 'Home' && !e.target.closest?.('button, a')) { e.preventDefault(); go(0); }
    else if (k === 'End' && !e.target.closest?.('button, a')) { e.preventDefault(); go(pages.length - 1); }
  });

  /* ---------- in-page links and #addresses turn to the right page ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const el = a && target(a.getAttribute('href'));
    if (!el || !book.contains(el)) return;
    e.preventDefault();
    history.replaceState(null, '', a.getAttribute('href'));
    reveal(el);
  });
  addEventListener('hashchange', () => reveal(target(location.hash)));
  const start = target(location.hash);
  if (start && start !== first) requestAnimationFrame(() => reveal(start, { instant: true }));
  addEventListener('resize', () => { if (turn && !turn.done) letGo(turn); });

  paint();
  return {
    get index() { return index; },
    get count() { return pages.length; },
    page: () => pages[index],
    pageOf,
    go,
    reveal,
  };
}
