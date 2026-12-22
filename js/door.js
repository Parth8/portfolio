// The door: every visit opens on a choice of three ways in.
// The portfolio lifts the door like a shutter; the other two navigate. It shows once per session, and links with a
// #hash skip it (see index.html). `door:open` fires as the page behind comes into view.

import { Cord, strokeCord, drawPlug, fitCanvas, clamp, easeOut, LEADS, GOLD } from './cord.js';

// The pink lead over the door. `aim(card)` swings the plug above a card's socket (450ms), or home with none;
// `seat(card, done)` pushes it in with a spark and calls back 160ms later.
function doorLead(door, cards) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'door-lead' });
  canvas.setAttribute('aria-hidden', 'true');
  door.append(canvas);
  const SIZE = 1.15, phone = matchMedia('(max-width:900px)');
  let cord, card = null, seated = false, from = null, t0 = 0, ms = 450, until = 0, raf = 0, spark = 0, last = 0;

  const size = () => (phone.matches ? 0.8 : SIZE);
  // where the cable enters the plug, which always points down
  function goal(view, box) {
    if (!card) {
      const top = door.querySelector('.door-cards').getBoundingClientRect().top - box.top;
      return phone.matches ? { x: view.w - 11, y: top + 30 } : { x: view.w * 0.88, y: top - 120 };
    }
    const r = card.getBoundingClientRect();
    const x = phone.matches ? r.right - box.left - 24 : r.left - box.left + r.width / 2;
    return { x, y: r.top - box.top - (seated ? 28 * size() - 6 : 44 * size()) };
  }
  function frame(now) {
    raf = 0;
    const view = canvas.isConnected && fitCanvas(canvas);
    if (!view) return;
    const box = canvas.getBoundingClientRect(), to = goal(view, box), anchor = { x: view.w - (phone.matches ? 10 : 250), y: -12 };
    let at = to;
    if (from) {
      const k = clamp((now - t0) / ms, 0, 1), e = easeOut(k);
      at = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * (seated ? 0 : 34) };
    }
    if (!cord) cord = new Cord(anchor, at, Math.hypot(at.x - anchor.x, at.y - anchor.y) * 1.06, 22);
    cord.length = Math.max(60, Math.hypot(at.x - anchor.x, at.y - anchor.y) * 1.05);
    cord.pin(0, anchor.x, anchor.y);
    cord.pin(-1, at.x, at.y); cord.pin(-2, at.x, at.y - 14);
    for (let i = Math.min(4, Math.ceil((now - (last || now)) / 8.3) || 1); i; i--) cord.step(1 / 120);
    last = now;
    view.begin();
    const { ctx } = view;
    strokeCord(ctx, cord.p, LEADS.pink, { width: phone.matches ? 6 : 7.5 });
    ctx.save(); ctx.translate(at.x, at.y); ctx.scale(size(), size());
    drawPlug(ctx, 0, 0, Math.PI / 2, LEADS.pink, { pins: 'jack', seated: !!spark });
    ctx.restore();
    if (spark) {
      const k = Math.min(1, (now - spark) / 160), y = at.y + 28 * size() - 6;
      ctx.lineWidth = 2.6 * (1 - k) + 0.4; ctx.lineCap = 'round'; ctx.strokeStyle = GOLD;
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2 + 0.3, r0 = 14 + 20 * k;
        ctx.beginPath(); ctx.moveTo(at.x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(at.x + Math.cos(a) * (r0 + 9), y + Math.sin(a) * (r0 + 9)); ctx.stroke();
      }
    }
    if (now < until) raf = requestAnimationFrame(frame);
  }
  const run = () => { until = performance.now() + 1800; if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  function move(next, seat, time) {
    const e = cord?.p[cord.n - 1];
    from = e ? { x: e.x, y: e.y } : null;
    card = next; seated = seat; ms = time; t0 = performance.now();
    run();
  }
  addEventListener('resize', run);
  // wait for the cards to land before the lead takes its measure
  setTimeout(run, 1400);
  return {
    aim: next => move(next, false, 450),
    seat(next, done) {
      move(next, true, 140);
      setTimeout(() => { spark = performance.now(); run(); }, 140);
      setTimeout(done, 300);
    },
  };
}

function doorLip(door) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'door-lip'); svg.setAttribute('viewBox', '0 0 100 40');
  svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M0 0 Q50 80 100 0');
  svg.append(path);
  door.after(svg); // ahead of the hero, or the page builder would sweep it into the last page
  return svg;
}

export function initDoor({ reduceMotion = false } = {}) {
  const root = document.documentElement;
  const door = document.getElementById('door');
  if (!door) return;
  if (!root.classList.contains('door-open')) { door.remove(); return; }

  const cards = [...door.querySelectorAll('.door-card')];
  const lead = reduceMotion ? null : doorLead(door, cards), lip = reduceMotion ? null : doorLip(door);
  let done = false, choosing = false;
  cards.forEach(card => {
    const aim = () => { if (!choosing && !done) lead?.aim(card); };
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') aim(); });
    card.addEventListener('focus', () => { if (card.matches(':focus-visible')) aim(); });
    card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !choosing && !done) lead?.aim(null); });
  });

  // entry: once each card has landed, hand its transform back to hover; then play the little scenes
  cards.forEach((card, i) => {
    card.addEventListener('animationend', e => { if (e.animationName === 'cardIn') card.classList.add('in'); });
    setTimeout(() => card.classList.add('play'), reduceMotion ? 0 : 1300 + i * 250);
    card.addEventListener('mouseenter', () => { card.classList.remove('play'); void card.offsetWidth; card.classList.add('play'); });
  });

  // modal: the page behind is inert and focus starts on the door. Wait a tick so parts built after us are covered too.
  let behind = [];
  queueMicrotask(() => {
    behind = [...document.body.children].filter(el => el !== door && !el.inert && el.tagName !== 'SCRIPT');
    behind.forEach(el => { el.inert = true; });
    door.tabIndex = -1;
    door.focus({ preventScroll: true });
  });
  const remember = () => { try { sessionStorage.setItem('pa-door', '1'); } catch { /* private mode */ } };
  function open() {
    if (!root.classList.contains('door-open')) return;
    root.classList.remove('door-open');
    behind.forEach(el => { el.inert = false; });
    dispatchEvent(new CustomEvent('door:open'));
  }

  function close() {
    open();
    door.hidden = true;
    door.classList.remove('lift');
    lip?.remove();
    document.querySelector('.fp.on')?.focus({ preventScroll: true });
    removeEventListener('keydown', onKey);
    removeEventListener('wheel', onWheel);
    removeEventListener('touchstart', onTouchStart);
    removeEventListener('touchmove', onTouchMove);
  }
  function portfolio() {
    if (done) return;
    done = true;
    remember();
    scrollTo(0, 0);
    if (reduceMotion) { close(); return; }
    door.classList.add('lift');
    lip.classList.add('go');
    // let the hero start rising while the shutter clears the top of the screen
    setTimeout(open, 550);
    setTimeout(close, 1000);
  }
  function leaveFor(card) {
    if (done) return;
    done = true;
    remember();
    card.classList.add('picked');
    door.classList.add('leaving');
    setTimeout(() => { location.href = card.href; }, reduceMotion ? 0 : 380);
  }
  // the plug goes in first, then the door answers
  function choose(card) {
    if (done || choosing) return;
    const go = () => (card.dataset.door === 'portfolio' ? portfolio() : leaveFor(card));
    if (!lead) { go(); return; }
    choosing = true;
    lead.seat(card, go);
  }

  door.addEventListener('click', e => {
    const t = e.target.closest('[data-door]');
    if (!t) return;
    e.preventDefault();
    if (t.classList.contains('door-card')) choose(t); else portfolio();
  });
  function onKey(e) {
    if (done || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[123]$/.test(e.key)) { e.preventDefault(); choose(cards[+e.key - 1]); }
    else if (['Escape', 'ArrowDown', 'PageDown', ' '].includes(e.key) && !e.target.closest?.('.door-card, button')) { e.preventDefault(); portfolio(); }
    else if (e.key === 'Escape') portfolio();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const i = cards.indexOf(document.activeElement);
      const next = cards[(Math.max(i, 0) + (e.key === 'ArrowRight' ? 1 : cards.length - 1)) % cards.length];
      next.focus();
    }
  }
  // "or just scroll": a firm scroll down at the top of the door means "show me the portfolio"
  let wheelSum = 0;
  function onWheel(e) {
    if (done) return;
    if (door.scrollHeight > door.clientHeight + 4 && door.scrollTop + door.clientHeight < door.scrollHeight - 4) return; // let a tall door scroll first
    wheelSum = Math.max(0, wheelSum + e.deltaY);
    if (wheelSum > 120) portfolio();
  }
  let ty = null;
  const onTouchStart = e => { ty = e.touches[0].clientY; };
  function onTouchMove(e) {
    if (done || ty == null) return;
    const atBottom = door.scrollTop + door.clientHeight >= door.scrollHeight - 4;
    if (atBottom && ty - e.touches[0].clientY > 90) portfolio();
  }
  addEventListener('keydown', onKey);
  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('touchstart', onTouchStart, { passive: true });
  addEventListener('touchmove', onTouchMove, { passive: true });

  // coming back with the Back button restores this page from memory: show the portfolio, not a half-closed door
  addEventListener('pageshow', e => { if (e.persisted && done) { door.classList.remove('leaving'); close(); } });
}
