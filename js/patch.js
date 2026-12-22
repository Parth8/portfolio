// The switchboard: vendor leads patched into one board in the hero, the cable over the work tabs,
// and the single open socket at Say hi where "you" plug in.
import { Cord, strokeCord, drawPlug, penArrow, fitCanvas, frameLoop, handlePointer,
  clamp, easeOut, easeBack, INK, NEON, PINK, GOLD, EGG, PAPER, LEADS } from './cord.js';

const MONO = '"DM Mono", ui-monospace, monospace';
const HAND = 'Caveat, cursive';
const PATCHED = 'pa-patched';
const isPatched = () => { try { return sessionStorage.getItem(PATCHED) === '1'; } catch { return false; } };
const setPatched = () => { try { sessionStorage.setItem(PATCHED, '1'); } catch { /* private mode: fine */ } };

const fonts = () => Promise.all([`12px ${MONO}`, `24px ${HAND}`, '20px "Bebas Neue"'].map(f => document.fonts.load(f))).catch(() => {});

// a luggage tag, strung to where its cable starts
function drawTag(ctx, { x, y, w, h, text, tilt, you, pins }) {
  ctx.save();
  ctx.translate(x + w / 2, y); ctx.rotate(tilt);
  const l = -w / 2 + 1, r = w / 2 - 1, t = -h / 2, b = h / 2, nose = 13;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(l, t + 2); ctx.lineTo(r - nose, t); ctx.lineTo(r, -5); ctx.lineTo(r, 5); ctx.lineTo(r - nose, b); ctx.lineTo(l, b - 1);
    for (let yy = b - 4; yy > t + 3; yy -= 5) ctx.lineTo(l + ((yy | 0) % 2 ? 1.6 : 0), yy); // torn end
    ctx.closePath();
  };
  ctx.save(); ctx.translate(1.5, 4); ctx.fillStyle = 'rgba(21,19,15,0.15)'; shape(); ctx.fill(); ctx.restore();
  shape(); ctx.fillStyle = PAPER; ctx.fill();
  ctx.strokeStyle = 'rgba(21,19,15,0.22)'; ctx.lineWidth = 1; ctx.stroke();
  // reinforced eyelet and string
  ctx.beginPath(); ctx.arc(r - 8, 0, 4, 0, 7); ctx.fillStyle = GOLD; ctx.fill();
  ctx.beginPath(); ctx.arc(r - 8, 0, 1.8, 0, 7); ctx.fillStyle = INK; ctx.fill();
  ctx.strokeStyle = '#8a7f63'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(r - 8, -1); ctx.quadraticCurveTo(r + 1, -8, r + 6, 0); ctx.quadraticCurveTo(r, 7, r - 8, 1); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (you) {
    ctx.fillStyle = PINK; ctx.font = `700 ${h > 26 ? 24 : 20}px ${HAND}`; ctx.fillText(text, -5, 0);
  } else {
    ctx.fillStyle = INK; ctx.font = `500 ${h > 26 ? 12 : 11}px ${MONO}`;
    ctx.fillText(text, -7, 0.5, w - 22);
  }
  if (pins) { // a scrap of tape holding it up
    ctx.rotate(-0.55); ctx.fillStyle = pins; ctx.globalAlpha = 0.82;
    ctx.fillRect(l - 12, -h / 2 - 2, 26, 8);
  }
  ctx.restore();
}

function socket(ctx, x, y, r = 11) {
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#f3dc9c'); g.addColorStop(0.5, '#b98f33'); g.addColorStop(1, '#6e541a');
  ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, 7); ctx.fillStyle = '#000'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.fillStyle = '#050403'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + 0.8, r * 0.55, 0.3, 2.85); ctx.strokeStyle = 'rgba(243,239,228,0.3)'; ctx.lineWidth = 1; ctx.stroke();
}

function lamp(ctx, x, y, color, flash = 0) {
  if (color) {
    const R = 13 + flash * 9, g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.save(); ctx.globalAlpha = 0.45 + flash * 0.4; ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 7); ctx.fillStyle = '#000'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fillStyle = color || '#3d382e'; ctx.fill();
  ctx.beginPath(); ctx.arc(x - 1.4, y - 1.6, 1.3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
}

function tape(ctx, x, y, w, h, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= 4; i++) ctx.lineTo(w / 2 - (i % 2) * 4, -h / 2 + (h * i) / 4);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = 3; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2) * 4, -h / 2 + (h * i) / 4);
  ctx.fillStyle = 'rgba(0,255,148,0.86)'; ctx.fill();
  ctx.fillStyle = 'rgba(243,239,228,0.28)'; ctx.fillRect(-w / 2 + 5, -h / 2 + 3, w - 10, 2);
  ctx.restore();
}

function sparks(ctx, list, now) {
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i], k = (now - s.t) / 340;
    if (k >= 1) { list.splice(i, 1); continue; }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 2.6 * (1 - k);
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2 + 0.3, r0 = 14 + 22 * easeOut(k), r1 = r0 + 9 * (1 - k);
      ctx.strokeStyle = j % 2 ? GOLD : '#00CC75';
      ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0); ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore();
  }
}

// a lead with some memory of its coil: the loose end swings out to the right and noses up
function curl(cord, dt, strength = 1) {
  const n = cord.n, g = 1400 * dt * dt * strength;
  for (let i = Math.floor(n * 0.45); i < n; i++) cord.p[i].x += g * 0.34;
  cord.p[n - 1].y -= g * 0.9;
  cord.p[n - 1].x += g * 0.5;
}

/* ================================================================ hero ================================================================ */

const WIDE = {
  W: 540, H: 600, board: { x: 300, y: 70, w: 215, h: 400, r: 16 }, lcd: { x: 322, y: 94, w: 171, h: 44, font: 14 },
  sockX: 330, sockY: [180, 234, 288, 342, 396], lampX: 492, strip: true,
  tag: { w: 108, h: 32, y: [40, 128, 216, 304, 392] }, plug: 1.15, lead: 7.5, loose: 190,
  out: [{ x: 408, y: 462 }, { x: 405, y: 545 }, { x: 490, y: 520 }, { x: 470, y: 612 }],
  note: { x: 244, y: 510, arrow: [272, 488, 296, 448, 312, 412] },
};
const PHONE = {
  W: 342, H: 280, board: { x: 204, y: 12, w: 130, h: 234, r: 12 }, lcd: { x: 214, y: 26, w: 110, h: 30, font: 11 },
  sockX: 238, sockY: [88, 132, 176, 220], lampX: 312, strip: false,
  tag: { w: 92, h: 25, y: [34, 82, 130, 182] }, plug: 0.92, lead: 6, loose: 74,
  out: [{ x: 290, y: 240 }, { x: 290, y: 272 }, { x: 320, y: 262 }, { x: 322, y: 290 }],
  note: { x: 140, y: 266, arrow: [176, 254, 204, 250, 222, 232] },
};
const VENDORS = [
  { id: 'Mastercard', lead: 'gold', pins: 'round2', home: 0, braid: true, tilt: -0.05, tape: GOLD },
  { id: 'FeatureSpace', lead: 'ink', pins: 'flat3', home: 2, tilt: 0.04 },
  { id: 'Equifax', lead: 'neonDark', pins: 'hex', home: 1, tilt: -0.03, tape: PINK },
  { id: 'DigiFi', lead: 'gray', pins: 'coax', home: 3, braid: true, tilt: 0.05, wide: true },
  { id: 'you', lead: 'pink', pins: 'jack', home: null, tilt: -0.07, you: true },
];
const BOARD_TILT = 1.2 * Math.PI / 180;

function initHero(canvas, { reduceMotion, flip }) {
  const root = document.documentElement;
  let L, view, cables, sockets, board, t0 = 0, started = false, wake = () => {};
  let lcdMsg = null, lcdUntil = 0, review = null, agent = null, nextBead = 0, beadTurn = 0, ran = 0;
  const beads = [], fx = [], flashes = [];
  const later = []; // {at, fn}: timed steps that run inside the frame loop
  const after = (ms, fn) => {
    if (reduceMotion) setTimeout(() => { fn(); settle(); }, ms);
    else later.push({ at: performance.now() + ms, fn });
  };

  const rot = (x, y) => {
    const cx = L.board.x + L.board.w / 2, cy = L.board.y + L.board.h / 2, c = Math.cos(BOARD_TILT), s = Math.sin(BOARD_TILT);
    return { x: cx + (x - cx) * c - (y - cy) * s, y: cy + (x - cx) * s + (y - cy) * c };
  };
  const plugLen = () => 28 * L.plug - 7; // seated, the collar sits inside the socket
  const seatTail = s => { const p = sockets[s]; return { x: p.x - plugLen(), y: p.y }; };
  const you = () => cables.find(c => c.you);
  const occupant = s => cables.find(c => c.socket === s);
  const live = () => cables.filter(c => c.socket != null).length;

  function build(phone) {
    L = phone ? PHONE : WIDE;
    sockets = L.sockY.map(y => rot(L.sockX, y));
    const list = VENDORS.filter(v => !(phone && v.wide));
    cables = list.map((v, i) => {
      const home = v.home != null && phone ? Math.min(v.home, 2) : v.home;
      const from = { x: L.tag.w + 3, y: L.tag.y[i] };
      const tail = home == null ? null : { x: L.sockX - 28 * L.plug + 7, y: L.sockY[home] };
      const length = tail ? Math.max(1.16 * Math.hypot(tail.x - from.x, tail.y - from.y), 110 * L.plug) : L.loose;
      // vendors wait part of the way over until their turn to plug in
      const wait = tail && { x: from.x + (tail.x - from.x) * 0.42, y: from.y + (tail.y - from.y) * 0.42 + 34 * L.plug };
      const cord = new Cord(from, wait || { x: from.x + 16, y: from.y + length }, length, phone ? 10 : 14);
      cord.pin(0, from.x, from.y);
      if (tail) cord.pin(1, from.x + 11, from.y + 1);
      cord.floor = L.H - 14;
      return { ...v, tagY: L.tag.y[i], tapeColor: v.tape, cord, base: length, home, socket: null, mode: wait ? 'wait' : 'loose', angle: 0, tail: wait, move: null };
    });
    cables.forEach(c => { if (c.tail) hold(c, c.tail, 0.18); });
    beads.length = fx.length = flashes.length = later.length = 0;
    agent = review = lcdMsg = null;
    for (let i = 0; i < 260; i++) physics(1 / 120, 0);
    if (reduceMotion || ran) { cables.forEach(c => { if (c.home != null) seat(c, c.home, true); }); settle(); }
  }

  /* ---------- a lead's plug end: pinned at its tail, with the node behind it pinned too so it leaves straight ---------- */
  function hold(c, tail, angle) {
    c.tail = tail; c.angle = angle;
    const d = 13 * L.plug;
    c.cord.pin(-1, tail.x, tail.y);
    c.cord.pin(-2, tail.x - Math.cos(angle) * d, tail.y - Math.sin(angle) * d);
  }
  function free(c) { c.mode = 'loose'; c.move = null; c.cord.unpin(-1); c.cord.unpin(-2); }
  function seat(c, s, silent) {
    c.socket = s; c.mode = 'seated'; c.move = null;
    c.cord.length = Math.max(c.base, 1.12 * Math.hypot(seatTail(s).x - c.cord.p[0].x, seatTail(s).y - c.cord.p[0].y));
    hold(c, seatTail(s), 0);
    if (silent) return;
    fx.push({ ...sockets[s], t: performance.now() });
    flashes[s] = performance.now();
  }
  // glide the plug from where it is into a socket
  function glide(c, s, ms, { lift = 0, ease = easeOut, done } = {}) {
    const from = { ...c.cord.end }, a0 = c.mode === 'loose' ? Math.atan2(from.y - c.cord.p[c.cord.n - 2].y, from.x - c.cord.p[c.cord.n - 2].x) : c.angle;
    c.mode = 'move'; c.socket = null;
    const to = seatTail(s);
    c.cord.length = Math.max(c.base, 1.12 * Math.hypot(to.x - c.cord.p[0].x, to.y - c.cord.p[0].y));
    const finish = () => { seat(c, s); done ? done() : plugged(c); };
    if (reduceMotion) { finish(); return; }
    c.move = { t0: performance.now(), ms, from, to, a0: Math.atan2(Math.sin(a0), Math.cos(a0)), lift, ease, finish, s };
    wake();
  }
  const freeSocket = c => {
    const open = s => !occupant(s) && !cables.some(o => o !== c && o.move?.s === s);
    if (c.home != null && open(c.home)) return c.home;
    return sockets.map((_, s) => s).reverse().find(open);
  };

  function say(text, ms = 2600) { lcdMsg = text; lcdUntil = ms === Infinity ? Infinity : performance.now() + ms; }

  function plugged(c) {
    if (c.you) return hello();
    say(`LIVE: ${c.id.toUpperCase()}`);
    bead(c);
  }
  function bead(c, delay = 0) { if (!reduceMotion && c.socket != null) beads.push({ c, t: -delay / 700, out: false }); }
  function hello() {
    say('HELLO, YOU', 5000);
    const seated = cables.filter(c => c.socket != null).sort((a, b) => a.socket - b.socket);
    seated.forEach((c, i) => { after(i * 90, () => { flashes[c.socket] = performance.now(); }); bead(c, 200 + i * 130); });
    setPatched();
    dispatchEvent(new CustomEvent('patch:you', { detail: { from: 'hero' } }));
  }

  /* ---------- a vendor pulled out: the agent brings it home ---------- */
  function unplugged(c) {
    if (c.you) return;
    say(`DRIFT: ${c.id.toUpperCase()}`, Infinity);
    const stamp = c.pulled = (c.pulled || 0) + 1;
    after(2600, () => {
      if (c.pulled !== stamp || c.mode !== 'loose') return;
      say('AGENT REMAPPING', Infinity);
      if (reduceMotion) { rescue(c); return; }
      agent = { c, t0: performance.now(), from: rot(L.lcd.x + 20, L.lcd.y + L.lcd.h), carrying: false };
    });
  }
  function rescue(c) {
    const s = freeSocket(c);
    if (s == null) return;
    glide(c, s, 700, {
      lift: 46, ease: k => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
      done: () => {
        agent && (agent.leaving = performance.now());
        review = s; say('HUMAN REVIEW', Infinity);
        after(600, () => { if (review !== s) return; review = null; say(`LIVE: ${c.id.toUpperCase()}`); bead(c); });
      },
    });
  }

  /* ---------- per frame ---------- */
  function physics(dt, now) {
    for (const c of cables) {
      const m = c.move;
      if (m) {
        const k = clamp((now - m.t0) / m.ms, 0, 1), e = m.ease(k);
        hold(c, { x: m.from.x + (m.to.x - m.from.x) * e, y: m.from.y + (m.to.y - m.from.y) * e - Math.sin(Math.PI * clamp(e, 0, 1)) * m.lift }, m.a0 * (1 - Math.min(1, k * 1.6)));
        if (k >= 1) { c.move = null; m.finish(); }
      } else if (c.mode === 'drag') {
        const tail = { x: c.tail.x + (c.target.x - c.tail.x) * 0.12, y: c.tail.y + (c.target.y - c.tail.y) * 0.12 };
        c.cord.length = Math.max(c.base, 1.06 * Math.hypot(tail.x - c.cord.p[0].x, tail.y - c.cord.p[0].y));
        hold(c, tail, 0);
      } else if (c.mode === 'loose') {
        c.cord.length += (c.base - c.cord.length) * 0.04;
        if (c.you) {
          curl(c.cord, dt);
          if (now) c.cord.end.x += Math.sin(now / 620) * 0.03 * L.plug;
        }
        const e = c.cord.end; e.x = clamp(e.x, 4, L.W - plugLen() - 4);
      }
      c.cord.step(dt);
    }
  }

  function step(dt, now) {
    if (!t0) return physics(dt, now);
    const el = now - t0;
    // vendors plug in one after another once the board has landed
    cables.forEach((c, i) => { if (c.mode === 'wait' && el > 600 + i * 180) glide(c, c.home, 340, { ease: easeBack, done: () => {} }); });
    for (let i = later.length - 1; i >= 0; i--) if (now >= later[i].at) later.splice(i, 1)[0].fn();
    physics(dt, now);
    for (let i = beads.length - 1; i >= 0; i--) {
      const b = beads[i];
      if (b.c.socket == null) { beads.splice(i, 1); continue; }
      b.t += dt / (b.out ? 0.55 : 0.8);
      if (b.t >= 1) {
        if (b.out) beads.splice(i, 1);
        else { flashes[b.c.socket] = now; b.out = true; b.t = 0; }
      }
    }
    if (now > nextBead && el > 1900) {
      const on = cables.filter(c => c.mode === 'seated' && !c.you);
      if (on.length) bead(on[beadTurn++ % on.length]);
      nextBead = now + 1400;
    }
    if (agent && !agent.leaving && !agent.carrying) {
      if (agent.c.mode !== 'loose') agent = null;
      else if (now - agent.t0 >= 500) { agent.carrying = true; rescue(agent.c); }
    }
  }

  /* ---------- drawing ---------- */
  function paintBoard() {
    const { board: b, lcd, W, H } = L, k = view.dpr * view.scale;
    board = document.createElement('canvas');
    board.width = Math.ceil(W * k); board.height = Math.ceil(H * k);
    const x = board.getContext('2d');
    x.scale(k, k);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    x.translate(cx, cy); x.rotate(BOARD_TILT); x.translate(-cx, -cy);
    // a soft, deep shadow, then a hard offset edge like the site's cards
    x.save(); x.shadowColor = 'rgba(21,19,15,0.32)'; x.shadowBlur = (L.strip ? 34 : 12) * k; x.shadowOffsetY = (L.strip ? 18 : 8) * k;
    x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, b.r); x.fillStyle = INK; x.fill(); x.restore();
    x.beginPath(); x.roundRect(b.x + (L.strip ? 7 : 4), b.y + 8, b.w, b.h, b.r); x.fillStyle = 'rgba(21,19,15,0.12)'; x.fill();
    const face = x.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    face.addColorStop(0, '#2b2822'); face.addColorStop(0.45, INK); face.addColorStop(1, '#0d0b08');
    x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, b.r); x.fillStyle = face; x.fill();
    x.beginPath(); x.roundRect(b.x + 5.5, b.y + 5.5, b.w - 11, b.h - 11, b.r - 4); x.strokeStyle = 'rgba(243,239,228,0.13)'; x.lineWidth = 1; x.stroke();
    for (const [sx, sy] of [[b.x + 14, b.y + b.h - 14], [b.x + b.w - 14, b.y + b.h - 14], [b.x + 14, b.y + 14], [b.x + b.w - 14, b.y + 14]]) {
      x.beginPath(); x.arc(sx, sy, 3.6, 0, 7); x.fillStyle = '#6d685c'; x.fill();
      x.beginPath(); x.moveTo(sx - 2.4, sy - 1.4); x.lineTo(sx + 2.4, sy + 1.4); x.strokeStyle = INK; x.lineWidth = 1.2; x.stroke();
    }
    // LCD bezel
    x.beginPath(); x.roundRect(lcd.x - 4, lcd.y - 4, lcd.w + 8, lcd.h + 8, 7); x.fillStyle = '#050403'; x.fill();
    x.beginPath(); x.roundRect(lcd.x, lcd.y, lcd.w, lcd.h, 4); x.fillStyle = '#0c1a12'; x.fill();
    // one rail per socket
    for (const sy of L.sockY) { x.fillStyle = 'rgba(243,239,228,0.07)'; x.fillRect(L.sockX, sy - 0.5, L.lampX - L.sockX, 1); }
    // output jack at the foot
    const o = L.out[0];
    x.beginPath(); x.arc(o.x, Math.min(o.y, b.y + b.h - 8), 11 * L.plug, 0, 7); x.fillStyle = '#000'; x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(243,239,228,0.42)';
    x.font = '17px "Bebas Neue", Impact, sans-serif'; x.letterSpacing = '3px';
    if (L.strip) x.fillText('ONE UNIFIED API', o.x, b.y + b.h - 36, b.w - 44);
    x.letterSpacing = '0px';
    tape(x, b.x + b.w * 0.4, b.y - 1, b.w * 0.52, 22 * L.plug, -0.055);
  }

  function lcdText(now) {
    if (lcdMsg && now < lcdUntil) return lcdMsg;
    lcdMsg = null;
    return `${live()} OF ${cables.length} LIVE`;
  }

  function draw(now = performance.now()) {
    const { ctx } = view, el = t0 ? now - t0 : reduceMotion ? 1e6 : 0;
    view.begin();
    // the board drops the last 24px into place
    const k = clamp(el / 500, 0, 1), drop = reduceMotion ? 0 : -24 * (1 - easeBack(k));

    // the one clean output, under everything else
    const [a, c1, c2, d] = L.out;
    const bez = t => {
      const u = 1 - t, sway = reduceMotion ? 0 : Math.sin(now / 1300) * 3 * t;
      return { x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * d.x + sway, y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * d.y + drop * (1 - t) };
    };
    ctx.save(); ctx.translate(0, drop); ctx.drawImage(board, 0, 0, L.W, L.H); ctx.restore();
    strokeCord(ctx, Array.from({ length: 18 }, (_, i) => bez(i / 17)), LEADS.neon, { width: L.lead * 1.75 });
    ctx.save(); ctx.translate(a.x, Math.min(a.y, L.board.y + L.board.h - 8) + drop);
    ctx.fillStyle = '#c79c3c'; ctx.beginPath(); ctx.roundRect(-9 * L.plug, -5, 18 * L.plug, 9, 2); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-11 * L.plug, 3, 22 * L.plug, 15 * L.plug, 4); ctx.fill();
    ctx.restore();

    ctx.save(); ctx.translate(0, drop);
    // LCD: glow, scanlines
    const text = lcdText(now), { lcd } = L;
    ctx.save();
    const mid = rot(lcd.x + lcd.w / 2, lcd.y + lcd.h / 2);
    ctx.translate(mid.x, mid.y); ctx.rotate(BOARD_TILT);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `500 ${lcd.font}px ${MONO}`;
    ctx.fillStyle = text.startsWith('DRIFT') ? PINK : text === 'HUMAN REVIEW' ? GOLD : NEON;
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 7;
    ctx.fillText(text, 0, 1, lcd.w - 10);
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let sy = -lcd.h / 2 + 2; sy < lcd.h / 2; sy += 3) ctx.fillRect(-lcd.w / 2, sy, lcd.w, 1);
    ctx.restore();

    sockets.forEach((p, s) => {
      const c = occupant(s);
      const drift = !c && cables.some(o => !o.you && o.home === s && o.pulled && o.socket == null);
      const color = c ? (review === s ? GOLD : c.you ? PINK : NEON) : drift ? PINK : null;
      const f = flashes[s] ? Math.max(0, 1 - (now - flashes[s]) / 320) : 0;
      const at = rot(L.lampX, L.sockY[s]);
      lamp(ctx, at.x, at.y, color, f);
      if (L.strip) { // a paper label strip says what is on the line
        const m = rot(422, L.sockY[s]);
        ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(BOARD_TILT);
        ctx.fillStyle = c ? '#EEE8D8' : 'rgba(243,239,228,0.09)'; ctx.fillRect(-52, -10, 104, 20);
        ctx.font = c?.you ? `700 19px ${HAND}` : `11px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c ? (c.you ? '#C01755' : INK) : '#a49f91';
        ctx.fillText(c ? c.id : 'open', 0, 0.5, 98);
        ctx.restore();
      }
      socket(ctx, p.x, p.y, 11 * L.plug);
    });
    ctx.restore();

    // leads, resting ones first so the one in hand is on top
    const order = [...cables].sort((x, y) => (x.mode === 'drag' || x.move ? 1 : 0) - (y.mode === 'drag' || y.move ? 1 : 0));
    for (const c of order) {
      const seated = c.mode === 'seated';
      ctx.save(); if (seated) ctx.translate(0, drop);
      const pts = seated && drop ? c.cord.p.map((p, i) => ({ x: p.x, y: i < 2 ? p.y - drop : p.y })) : c.cord.p;
      strokeCord(ctx, pts, LEADS[c.lead], { width: L.lead, braid: c.braid });
      const n = c.cord.n, e = c.cord.end, q = c.cord.p[n - 2];
      const angle = c.mode === 'loose' ? Math.atan2(e.y - q.y, e.x - q.x) : c.angle;
      ctx.translate(e.x, e.y); ctx.scale(L.plug, L.plug);
      drawPlug(ctx, 0, 0, angle, LEADS[c.lead], { pins: c.pins, seated, lift: c.mode === 'drag' ? -5 : 0 });
      ctx.restore();
    }

    for (const b of beads) {
      if (b.t < 0) continue;
      const p = b.out ? bez(b.t) : b.c.cord.at(b.t);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y + (b.out || !drop ? 0 : drop), 14);
      g.addColorStop(0, 'rgba(0,255,148,0.85)'); g.addColorStop(1, 'rgba(0,255,148,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - 14, p.y - 14, 28, 28);
      ctx.beginPath(); ctx.arc(p.x, p.y, b.out ? 5.5 : 4.2, 0, 7); ctx.fillStyle = EGG; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#00AA63'; ctx.stroke();
    }

    cables.forEach(c => drawTag(ctx, { x: 0, y: c.tagY, w: L.tag.w, h: L.tag.h, text: c.id, tilt: c.tilt, you: c.you, pins: c.tapeColor }));

    // the pen note by the free socket
    const u = you(), open = u.socket == null ? freeSocket(u) : null;
    const note = reduceMotion ? 1 : clamp((el - 1700) / 400, 0, 1);
    if (open != null && note && u.mode !== 'drag' && live() === cables.length - 1) {
      ctx.save(); ctx.globalAlpha = note;
      ctx.fillStyle = PINK; ctx.font = `700 ${L.strip ? 23 : 19}px ${HAND}`; ctx.textAlign = 'center';
      ctx.translate(L.note.x, L.note.y); ctx.rotate(-0.06); ctx.fillText('one port open', 0, 0);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = note;
      const [x0, y0, mx, my, x1, y1] = L.note.arrow;
      // the arrow finds whichever socket is open
      const t = sockets[open], same = open === sockets.length - 1;
      penArrow(ctx, x0, y0, mx, my, same ? x1 : t.x - 16, same ? y1 : t.y + 13);
      ctx.restore();
    }

    sparks(ctx, fx, now);
    drawAgent(ctx, now);
  }

  function drawAgent(ctx, now) {
    if (!agent) return;
    const mid = c => ({ x: c.cord.end.x + 15 * L.plug, y: c.cord.end.y + 2 });
    let p = mid(agent.c), alpha = 1;
    if (!agent.carrying) {
      const k = easeOut(clamp((now - agent.t0) / 500, 0, 1));
      p = { x: agent.from.x + (p.x - agent.from.x) * k, y: agent.from.y + (p.y - agent.from.y) * k - Math.sin(Math.PI * k) * 30 };
      alpha = Math.min(1, k * 4);
    } else if (agent.leaving) {
      const k = (now - agent.leaving) / 500;
      if (k >= 1) { agent = null; return; }
      p = { x: p.x + 20 * k, y: p.y + 26 * k }; alpha = 1 - k;
    }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(p.x, p.y); ctx.scale(L.strip ? 1.15 : 1, L.strip ? 1.15 : 1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20); ctx.lineTo(5.5, 15.5); ctx.lineTo(9, 23); ctx.lineTo(13, 21); ctx.lineTo(9.5, 14); ctx.lineTo(16, 13.5); ctx.closePath();
    ctx.fillStyle = NEON; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(13, 22, 46, 19, 4); ctx.fillStyle = NEON; ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = `500 11px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('agent', 36, 32);
    ctx.restore();
  }

  // reduced motion: run the physics to rest and draw once
  function settle() {
    for (let i = 0; i < 240; i++) physics(1 / 120, 0);
    draw();
  }

  /* ---------- size, start, pointer ---------- */
  function resize() {
    const phone = canvas.clientHeight < canvas.clientWidth;
    const rebuild = !L || (L === PHONE) !== phone;
    if (rebuild) L = phone ? PHONE : WIDE;
    const v = fitCanvas(canvas, L.W, L.H);
    if (!v) { if (rebuild) L = null; return; }
    view = v;
    if (rebuild) build(phone);
    paintBoard();
    draw();
    wake();
  }
  function start() {
    if (started) return;
    started = true;
    fonts().then(() => {
      if (reduceMotion) { if (view) settle(); return; }
      t0 = ran = performance.now();
      wake();
    });
  }

  wake = frameLoop(canvas, { flip, step, draw, busy: () => !reduceMotion });
  if (reduceMotion) wake = () => {};
  new ResizeObserver(resize).observe(canvas);
  resize();
  // the web font sheet can arrive after the first paint: repaint when its faces do
  const repaint = () => { if (view) { paintBoard(); draw(); } };
  fonts().then(repaint);
  document.fonts.addEventListener('loadingdone', repaint);
  addEventListener('door:open', start, { once: true });
  if (!root.classList.contains('door-open')) start();
  addEventListener('flip:prepare', e => { if (e.detail.page.contains(canvas) && view) draw(); });

  handlePointer(canvas, () => view, {
    hit(at, touch) {
      if (!cables) return null;
      const r = (touch ? 44 : 34) / view.scale;
      let best = null, bd = r;
      for (const c of cables) {
        const n = c.cord.n, e = c.cord.end, q = c.cord.p[n - 2];
        const a = c.mode === 'loose' ? Math.atan2(e.y - q.y, e.x - q.x) : c.angle;
        const d = Math.hypot(at.x - e.x - Math.cos(a) * 15 * L.plug, at.y - e.y - Math.sin(a) * 15 * L.plug);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    },
    down(c, at) { c.grab = { at, was: c.mode, socket: c.socket }; },
    drag(c, at) {
      c.target = { x: clamp(at.x - 14 * L.plug, 2, L.W - plugLen() - 2), y: clamp(at.y, 8, L.H - 10) };
      if (c.mode !== 'drag') {
        const was = c.socket;
        c.tail = { ...c.cord.end }; c.socket = null; c.move = null; c.mode = 'drag';
        if (agent?.c === c) agent = null;
        if (review === was) review = null;
        c.pulled = (c.pulled || 0) + 1;
        if (!c.you) say(`DRIFT: ${c.id.toUpperCase()}`, Infinity);
        else if (was != null) lcdMsg = null;
      }
      if (reduceMotion) { c.tail = c.target; hold(c, c.tail, 0); settle(); }
      wake();
    },
    up(c, tapped) {
      if (tapped) { // a tap plugs a loose lead in
        const s = c.socket == null && !c.move ? freeSocket(c) : null;
        if (s != null && c.mode !== 'wait') glide(c, s, 420, { lift: 40 });
        return;
      }
      if (c.mode !== 'drag') return;
      const tip = { x: c.target.x + plugLen(), y: c.target.y };
      let s = null, bd = 40;
      sockets.forEach((p, i) => { const d = Math.hypot(tip.x - p.x, tip.y - p.y); if (!occupant(i) && d < bd) { bd = d; s = i; } });
      if (s != null) glide(c, s, 140);
      else { free(c); unplugged(c); if (reduceMotion) settle(); }
    },
    hover(at, vx, vy) {
      if (reduceMotion) return;
      for (const c of cables) c.cord.strum(at.x, at.y, vx, vy);
    },
  });
}

/* ================================================================ work tabs ================================================================ */

// One neon lead that stays plugged into whichever case is open.
function initWork(canvas, { reduceMotion, flip }) {
  const section = canvas.closest('section') || document;
  let view, cord, tab = section.querySelector('[role="tab"][aria-selected="true"]'), goal, move = null, restUntil = 0;

  // where the plug sits for the open tab: coming up from below if there is room, else down from above
  function target() {
    if (!tab || !view) return null;
    const c = canvas.getBoundingClientRect(), t = tab.getBoundingClientRect();
    if (!t.width) return null;
    const below = c.bottom - t.bottom, above = t.top - c.top, up = below >= above;
    const edge = up ? t.bottom - c.top : t.top - c.top, dir = up ? -1 : 1;
    const x = clamp(t.right - c.left - Math.min(t.width * 0.2, 44), 24, view.w - 12);
    const size = view.w < 600 ? 0.72 : 1, reach = 28 * size - 3; // the plug's front sits just inside the tab
    return { x, y: edge - dir * reach, size, angle: dir * Math.PI / 2, from: { x: -12, y: edge - dir * (reach + 4) } };
  }
  const slack = d => d + (8 * 12 * 12) / (3 * Math.max(d, 60));
  function set(x, y, angle, extra = 0) {
    cord.pin(-1, x, y);
    cord.pin(-2, x - Math.cos(angle) * 14, y - Math.sin(angle) * 14);
    cord.length = slack(Math.hypot(x - goal.from.x, y - goal.from.y)) + extra;
  }
  function place(animate) {
    const next = target();
    if (!next) return;
    const prev = goal;
    goal = next;
    if (!cord) {
      cord = new Cord(goal.from, goal, 100, 22);
    }
    cord.floor = view.h - 7;
    cord.pin(0, goal.from.x, goal.from.y);
    if (animate && prev && !reduceMotion && Math.abs(prev.x - goal.x) + Math.abs(prev.y - goal.y) > 2) {
      move = { t0: performance.now(), from: { x: cord.end.x, y: cord.end.y }, to: goal };
    } else {
      move = null;
      set(goal.x, goal.y, goal.angle);
      for (let i = 0; i < 200; i++) cord.step(1 / 120);
      draw();
    }
    restUntil = performance.now() + 1800;
    wake();
  }
  function step(dt, now) {
    if (!cord) return;
    if (move) {
      // 450ms: pull out, swing across, push in
      const k = clamp((now - move.t0) / 450, 0, 1), { from, to } = move;
      const out = Math.sin(Math.PI / 2 * clamp(k / 0.2, 0, 1)) * (1 - clamp((k - 0.8) / 0.2, 0, 1));
      const s = clamp((k - 0.12) / 0.7, 0, 1), e = s < 0.5 ? 2 * s * s : 1 - (-2 * s + 2) ** 2 / 2;
      const back = -Math.sign(to.angle) * 10 * out;
      set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + back + Math.sign(-to.angle) * Math.sin(Math.PI * e) * 10, to.angle, 26 * Math.sin(Math.PI * s));
      if (k >= 1) { move = null; set(to.x, to.y, to.angle); }
    }
    cord.step(dt);
  }
  function draw() {
    if (!view || !cord) return;
    view.begin();
    const { ctx } = view;
    strokeCord(ctx, cord.p, LEADS.neon, { width: 6 * goal.size });
    const e = cord.end;
    ctx.translate(e.x, e.y); ctx.scale(goal.size, goal.size);
    drawPlug(ctx, 0, 0, goal.angle, LEADS.neon, { pins: 'jack', seated: !move });
  }
  const resize = () => { view = fitCanvas(canvas) || view; if (view) { place(false); } };
  const wake = frameLoop(canvas, { flip, step, draw, busy: now => !reduceMotion && (move || now < restUntil) });
  new ResizeObserver(resize).observe(canvas);
  resize();
  addEventListener('case:change', e => {
    tab = e.detail?.tab || section.querySelector('[role="tab"][aria-selected="true"]');
    place(true);
  });
  addEventListener('flip:prepare', e => { if (e.detail.page.contains(canvas)) { view = fitCanvas(canvas) || view; place(false); } });
  // the tabs move under the canvas when a tab row scrolls or the page settles
  let queued = 0;
  addEventListener('scroll', e => {
    if (queued || !e.target.contains?.(tab)) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      const n = target();
      if (n && goal && !move && Math.abs(n.x - goal.x) + Math.abs(n.y - goal.y) > 1) place(false);
    });
  }, { capture: true, passive: true });
  addEventListener('flip:change', () => place(false));
  document.fonts.ready.then(() => place(false));
}

/* ================================================================ say hi ================================================================ */

function initContact(canvas, { reduceMotion, flip, receipt }) {
  const section = canvas.closest('section');
  let view, L, cord, sock, state = isPatched() ? 'in' : 'out', move = null, target, tail, flash = 0, since = 0;
  const fx = [];
  const layout = phone => (phone
    ? { W: 342, H: 160, tag: { w: 80, h: 26, y: 40 }, plate: { x: 234, y: 40, w: 100, h: 84 }, sock: { x: 264, y: 82 }, loose: 92, plug: 1, note: { x: 150, y: 146 } }
    : { W: 420, H: 220, tag: { w: 96, h: 32, y: 56 }, plate: { x: 292, y: 56, w: 120, h: 104 }, sock: { x: 326, y: 108 }, loose: 140, plug: 1.15, note: { x: 204, y: 196 } });
  const len = () => 28 * L.plug;
  const seated = () => ({ x: sock.x - len() + 7, y: sock.y });
  const full = () => Math.max(L.loose, 1.16 * Math.hypot(seated().x - cord.p[0].x, seated().y - cord.p[0].y));

  function hold(at) {
    tail = at;
    cord.pin(-1, at.x, at.y); cord.pin(-2, at.x - 14, at.y);
  }
  function mark() { section?.classList.toggle('patched', state === 'in'); }
  function build() {
    sock = L.sock;
    const from = { x: L.tag.w + 3, y: L.tag.y };
    cord = new Cord(from, { x: from.x + 22, y: from.y + L.loose }, L.loose);
    cord.pin(0, from.x, from.y);
    cord.floor = L.H - 12;
    move = null;
    if (state === 'in') { cord.length = full(); hold(seated()); }
    else { state = 'out'; }
    for (let i = 0; i < 300; i++) physics(1 / 120, 0);
    mark();
  }
  function connect() {
    state = 'in'; move = null; cord.length = full(); hold(seated());
    flash = since = performance.now();
    fx.push({ ...sock, t: flash });
    mark();
    setPatched();
    receipt?.approve();
    dispatchEvent(new CustomEvent('patch:you', { detail: { from: 'contact' } }));
    if (reduceMotion) settle();
    wake();
  }
  function glide(ms, lift) {
    if (reduceMotion) { connect(); return; }
    move = { t0: performance.now(), ms, lift, from: { x: cord.end.x, y: cord.end.y } };
    state = 'move';
    cord.length = full();
    wake();
  }
  function physics(dt, now) {
    if (move) {
      const k = clamp((now - move.t0) / move.ms, 0, 1), e = easeOut(k), to = seated();
      hold({ x: move.from.x + (to.x - move.from.x) * e, y: move.from.y + (to.y - move.from.y) * e - Math.sin(Math.PI * e) * move.lift });
      if (k >= 1) connect();
    } else if (state === 'drag') {
      const at = { x: tail.x + (target.x - tail.x) * 0.12, y: tail.y + (target.y - tail.y) * 0.12 };
      cord.length = Math.max(L.loose, 1.06 * Math.hypot(at.x - cord.p[0].x, at.y - cord.p[0].y));
      hold(at);
    } else if (state === 'out') {
      cord.length += (L.loose - cord.length) * 0.05;
      const e = cord.end;
      curl(cord, dt);
      if (now) e.x += Math.sin(now / 640) * 0.035;
      e.x = clamp(e.x, 4, L.W - len() - 4);
    }
    cord.step(dt);
  }
  function draw(now = performance.now()) {
    if (!view) return;
    const { ctx } = view, p = L.plate, on = state === 'in';
    view.begin();
    // a wall plate with one jack
    ctx.save(); ctx.translate(p.x + p.w / 2, p.y + p.h / 2); ctx.rotate(0.03); ctx.translate(-p.x - p.w / 2, -p.y - p.h / 2);
    ctx.fillStyle = 'rgba(21,19,15,0.14)'; ctx.beginPath(); ctx.roundRect(p.x + 4, p.y + 8, p.w, p.h, 12); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(243,239,228,0.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(p.x + 5.5, p.y + 5.5, p.w - 11, p.h - 11, 8); ctx.stroke();
    tape(ctx, p.x + p.w * 0.55, p.y, p.w * 0.6, 18, 0.07);
    ctx.restore();
    lamp(ctx, p.x + p.w - 22, sock.y, on ? NEON : null, flash ? Math.max(0, 1 - (now - flash) / 500) : 0);
    socket(ctx, sock.x, sock.y, 12 * L.plug);
    strokeCord(ctx, cord.p, LEADS.pink, { width: 8 });
    const e = cord.end, q = cord.p[cord.n - 2];
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(L.plug, L.plug);
    drawPlug(ctx, 0, 0, state === 'out' ? Math.atan2(e.y - q.y, e.x - q.x) : 0, LEADS.pink, { pins: 'jack', seated: on, lift: state === 'drag' ? -5 : 0 });
    ctx.restore();
    drawTag(ctx, { x: 0, y: L.tag.y, w: L.tag.w, h: L.tag.h, text: 'you', tilt: -0.07, you: true, pins: PINK });
    if (on) {
      const k = reduceMotion || !since ? 1 : clamp((now - since - 150) / 500, 0, 1);
      ctx.save();
      ctx.font = `700 ${L.W > 400 ? 27 : 23}px ${HAND}`; ctx.fillStyle = INK; ctx.textAlign = 'center';
      ctx.translate(L.note.x, L.note.y); ctx.rotate(-0.04);
      const w = ctx.measureText("now that's a connection").width;
      ctx.beginPath(); ctx.rect(-w / 2 - 4, -30, (w + 8) * easeOut(k), 44); ctx.clip(); // written left to right
      ctx.fillText("now that's a connection", 0, 0);
      ctx.restore();
    }
    sparks(ctx, fx, now);
  }
  function settle() { for (let i = 0; i < 240; i++) physics(1 / 120, 0); draw(); }
  function resize() {
    const phone = canvas.clientWidth / Math.max(1, canvas.clientHeight) > 2.05;
    const next = layout(phone), rebuild = !L || L.W !== next.W;
    const v = fitCanvas(canvas, next.W, next.H);
    if (!v) return;
    view = v; L = next;
    if (rebuild) build();
    draw(); wake();
  }
  let wake = () => {};
  const loop = frameLoop(canvas, { flip, step: physics, draw, busy: () => !reduceMotion });
  if (!reduceMotion) wake = loop;
  new ResizeObserver(resize).observe(canvas);
  resize();
  fonts().then(() => draw());
  addEventListener('flip:prepare', e => { if (e.detail.page.contains(canvas)) resize(); });
  addEventListener('patch:you', e => {
    if (e.detail?.from === 'contact' || state === 'in') return;
    state = 'in'; since = 0;
    if (cord) { cord.length = full(); hold(seated()); mark(); settle(); }
  });
  mark();

  handlePointer(canvas, () => view, {
    hit(at, touch) {
      if (!cord) return null;
      const r = (touch ? 44 : 34) / view.scale, e = cord.end, q = cord.p[cord.n - 2];
      const a = state === 'out' ? Math.atan2(e.y - q.y, e.x - q.x) : 0;
      if (Math.hypot(at.x - e.x - Math.cos(a) * 15, at.y - e.y - Math.sin(a) * 15) < r) return 'plug';
      return state === 'out' && Math.hypot(at.x - sock.x, at.y - sock.y) < r ? 'socket' : null;
    },
    down() {},
    drag(what, at) {
      if (what !== 'plug') return;
      target = { x: clamp(at.x - 14 * L.plug, 2, L.W - len() - 2), y: clamp(at.y, 8, L.H - 10) };
      if (state !== 'drag') { tail = { x: cord.end.x, y: cord.end.y }; state = 'drag'; move = null; mark(); }
      if (reduceMotion) { hold(target); settle(); }
      wake();
    },
    up(what, tapped) {
      if (tapped) { if (state === 'out') glide(460, 46); return; }
      if (state !== 'drag') return;
      if (Math.hypot(target.x + len() - sock.x, target.y - sock.y) < 40) { glide(140, 0); return; }
      state = 'out'; cord.unpin(-1); cord.unpin(-2);
      if (reduceMotion) settle();
      wake();
    },
    hover(at, vx, vy) { if (!reduceMotion) cord?.strum(at.x, at.y, vx, vy); },
  });
}

export function initPatch({ reduceMotion = false, flip = null, receipt = null } = {}) {
  const opts = { reduceMotion, flip, receipt };
  const hero = document.getElementById('patchHero');
  const work = document.getElementById('patchWork');
  const contact = document.getElementById('patchContact');
  if (hero) initHero(hero, opts);
  if (work) initWork(work, opts);
  if (contact) initContact(contact, opts);
}
