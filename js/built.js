// Built: one stage. Desktop: names at the left (a tablist), the chosen project beside them.
// Phone: the same names above a swipeable reel. Each story folds open beneath its project.

const wide = matchMedia('(min-width: 901px)');

export function initBuilt({ flip, reduceMotion } = {}) {
  const sec = document.getElementById('sec-built');
  const list = document.getElementById('builtList');
  const stage = document.getElementById('builtStage');
  if (!list || !stage) return;
  const tabs = [...list.querySelectorAll('[role="tab"][data-p]')];
  const items = tabs.map(t => stage.querySelector(`#p-${t.dataset.p}`));
  if (!tabs.length || items.some(p => !p)) return;
  items.forEach(p => { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-label', tabs[items.indexOf(p)].textContent.trim()); });
  stage.classList.add('is-ready');

  /* ---------- stories ---------- */
  // the button says what the click costs: "Read the story · 1 min"
  const readLabel = p => {
    const words = p.querySelector('.project-desc')?.textContent.trim().split(/\s+/).length || 0;
    return `Read the story · ${Math.max(1, Math.round(words / 200))} min`;
  };
  function setOpen(p, on) {
    const btn = p.querySelector('.project-toggle');
    if (!btn) return;
    p.classList.toggle('open', on);
    btn.setAttribute('aria-expanded', String(on));
    const label = btn.querySelector('.pt-label');
    if (label) label.textContent = on ? 'Close the story' : readLabel(p);
    // a folded story must not be reachable by Tab
    const more = p.querySelector('.project-more');
    if (more) more.inert = !on;
  }
  // phones: the reel is as tall as the card on show, not the tallest one
  function fit() {
    const p = items[current];
    stage.style.height = !wide.matches && p?.offsetHeight ? `${p.offsetHeight + 20}px` : '';
  }
  // stories fold open with a transition, so follow the card as it grows
  const sizes = new ResizeObserver(entries => { fit(); entries.forEach(e => legible(e.target)); });
  items.forEach(p => sizes.observe(p));
  for (const p of items) {
    setOpen(p, false);
    p.querySelector('.project-toggle')?.addEventListener('click', e => {
      const opening = !p.classList.contains('open');
      setOpen(p, opening);
      // once the story has its height, or there is nothing to scroll to
      const btn = e.currentTarget;
      if (opening) setTimeout(() => bringUp(btn, 0.4), reduceMotion ? 0 : 560);
    });
  }
  // scroll the page (not the reel) so el sits about `at` of the way down, if it is lower than that
  function bringUp(el, at) {
    const delta = el.getBoundingClientRect().top - innerHeight * at;
    if (delta > 0) (flip ? flip.page() : window).scrollBy({ top: delta, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  /* ---------- drawings: a label that would render under 12px is not drawn ---------- */
  // small frames that hold nothing but their label go with it
  const FRAMES = '.ck-chip, .ck-on, .po-chip, .po-on, .po-export, .tk-island, .tk-island-in';
  function legible(p) {
    if (!p.offsetWidth) return;
    p.querySelectorAll('.pr-art .tiny').forEach(el => el.classList.remove('tiny'));
    const small = [...p.querySelectorAll('.pr-art text')].filter(t => {
      const m = t.ownerSVGElement.getScreenCTM();
      return m && parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b) < 11.9;
    });
    small.forEach(t => (t.closest(FRAMES) || t).classList.add('tiny'));
  }

  // the credit drawing is two halves: side by side on a desk, card over ledger on a phone
  function stack() {
    const half = [['.cc-left', 'xMinYMid meet', '0'], ['.cc-slip', 'xMaxYMid meet', '50%']];
    for (const [sel, side, y] of half) {
      const svg = stage.querySelector(sel);
      svg?.setAttribute('height', wide.matches ? '100%' : '50%');
      svg?.setAttribute('y', wide.matches ? '0' : y);
      svg?.setAttribute('preserveAspectRatio', wide.matches ? side : 'xMidYMid meet');
    }
  }
  stack();

  /* ---------- colour: the page and the nav take the project's ---------- */
  function dress(i) {
    sec.dataset.proj = items[i].dataset.project;
    const css = getComputedStyle(sec), v = name => css.getPropertyValue(name).trim();
    dispatchEvent(new CustomEvent('page:tone', { detail: { id: 'sec-built', bg: v('--bg'), ink: v('--fg') } }));
  }
  // the new colour spreads from the chosen name; with reduced motion the two pages cross-fade
  function wipe(from, change) {
    if (!document.startViewTransition) return change();
    const root = document.documentElement, r = from.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!reduceMotion) root.classList.add('built-wipe');
    // the colour must already be the new one when the picture is taken
    sec.style.transition = 'none';
    const vt = document.startViewTransition(change);
    vt.ready.then(() => {
      if (reduceMotion) return;
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
    vt.finished.finally(() => { root.classList.remove('built-wipe'); sec.style.transition = ''; });
  }

  /* ---------- selection ---------- */
  let current = -1;
  function mark(i) {
    if (i === current) return;
    if (items[current]) setOpen(items[current], false);
    current = i;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    items.forEach((p, k) => p.classList.toggle('is-active', k === i));
    dress(i);
    fit();
    legible(items[i]);
  }
  // the reel scrolls itself only; the page stays where it is
  const slideTo = (i, instant) => stage.scrollTo({
    left: items[i].offsetLeft - items[0].offsetLeft,
    behavior: instant || reduceMotion ? 'auto' : 'smooth',
  });
  let sliding = 0;
  function select(i, { instant = false } = {}) {
    const changed = i !== current;
    const change = () => {
      mark(i);
      if (wide.matches) return;
      // names in between must not light up while the reel travels to the chosen one
      clearTimeout(sliding);
      sliding = setTimeout(() => { sliding = 0; }, 700);
      slideTo(i, true);
    };
    if (changed && !instant) wipe(tabs[i], change);
    else change();
  }

  list.addEventListener('click', e => {
    const i = tabs.indexOf(e.target.closest('[role="tab"]'));
    if (i >= 0) select(i);
  });
  list.addEventListener('keydown', e => {
    const i = tabs.indexOf(e.target);
    if (i < 0) return;
    const n = tabs.length;
    const j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    const k = (j + n) % n;
    tabs[k].focus({ preventScroll: true });
    select(k);
  });

  let frame = 0;
  stage.addEventListener('scroll', () => {
    if (wide.matches || sliding || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const step = items[1] ? items[1].offsetLeft - items[0].offsetLeft : 0;
      const atEnd = stage.scrollLeft >= stage.scrollWidth - stage.clientWidth - 2;
      if (step) mark(atEnd ? items.length - 1 : Math.min(items.length - 1, Math.round(stage.scrollLeft / step)));
    });
  }, { passive: true });
  wide.addEventListener('change', () => { stack(); fit(); legible(items[current]); if (!wide.matches) slideTo(current, true); });

  /* ---------- #p-name addresses ---------- */
  const indexOf = id => items.findIndex(p => p.id === id);
  function show(id) {
    const i = indexOf(id);
    if (i < 0) return false;
    // the page may have just appeared: the reel has a size only now
    select(i, { instant: true });
    // on a phone the names can push the card below the fold
    if (!wide.matches) requestAnimationFrame(() => bringUp(stage, 0.3));
    else if (flip) flip.page().scrollTo({ top: 0 });
    else list.scrollIntoView({ block: 'center' });
    return true;
  }
  addEventListener('flip:reveal', e => { if (show(e.detail.id)) e.preventDefault(); });
  // a hidden page has no size, so the reel is placed again when its page turns up
  addEventListener('flip:change', e => { if (!wide.matches && e.detail.page.contains(stage)) { fit(); slideTo(current, true); } });
  if (!flip) addEventListener('hashchange', () => show(location.hash.slice(1)));

  const linked = indexOf(location.hash.slice(1));
  mark(Math.max(0, linked));
  if (!wide.matches) slideTo(current, true);
  // a link that arrived before this file did has scrolled the page to the project: keep the title in view
  else if (linked >= 0 && flip) requestAnimationFrame(() => flip.page().scrollTo({ top: 0 }));
}
