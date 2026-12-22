// Patch cables: a small verlet rope, the drawing that makes it look like a real lead, and a frame loop
// that only runs while its canvas can be seen.

export const INK = '#15130F', NEON = '#00FF94', PINK = '#FF2D78', GOLD = '#E6B547', EGG = '#F3EFE4', PAPER = '#FBF8EF';
// body colour and the shade of its underside
export const LEADS = {
  gold: ['#E6B547', '#A8822A'], ink: ['#2A2721', '#070605'], neonDark: ['#00CC75', '#008A50'],
  gray: ['#8C887D', '#5F5B52'], pink: ['#FF2D78', '#C01755'], neon: ['#00FF94', '#00AA63'],
};
const G = 1400, DAMP = 0.985;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const easeOut = k => 1 - (1 - k) ** 3;
export const easeBack = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

export class Cord {
  constructor(a, b, length, n = 14) {
    this.n = n;
    this.length = length;
    this.pins = new Map();
    this.floor = Infinity;
    this.p = Array.from({ length: n }, (_, i) => {
      const k = i / (n - 1), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * length * 0.12;
      return { x, y, px: x, py: y };
    });
  }
  get end() { return this.p[this.n - 1]; }
  pin(i, x, y) { this.pins.set(i < 0 ? this.n + i : i, { x, y }); }
  unpin(i) { this.pins.delete(i < 0 ? this.n + i : i); }
  step(dt, passes = 12) {
    const { p, pins, n } = this, seg = this.length / (n - 1);
    for (let i = 0; i < n; i++) {
      const q = p[i], held = pins.get(i);
      if (held) { q.px = q.x = held.x; q.py = q.y = held.y; continue; }
      const vx = (q.x - q.px) * DAMP, vy = (q.y - q.py) * DAMP;
      q.px = q.x; q.py = q.y;
      q.x += vx; q.y += vy + G * dt * dt;
    }
    for (let k = 0; k < passes; k++) {
      for (let i = 0; i < n - 1; i++) {
        const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
        const wa = pins.has(i) ? 0 : 1, wb = pins.has(i + 1) ? 0 : 1;
        if (!wa && !wb) continue;
        const f = (d - seg) / d / (wa + wb);
        a.x += dx * f * wa; a.y += dy * f * wa;
        b.x -= dx * f * wb; b.y -= dy * f * wb;
      }
      for (let i = 0; i < n; i++) if (p[i].y > this.floor && !pins.has(i)) { p[i].y = this.floor; p[i].px += (p[i].x - p[i].px) * 0.3; }
    }
  }
  // a passing pointer drags the nodes near it, up to fraction `upto` of the lead
  strum(x, y, vx, vy, upto = 1, reach = 60) {
    for (let i = 1; i < (this.n - 1) * upto; i++) {
      const q = this.p[i];
      if (this.pins.has(i) || Math.hypot(q.x - x, q.y - y) > reach) continue;
      q.px -= clamp(vx * 0.25, -9, 9); q.py -= clamp(vy * 0.25, -9, 9);
    }
  }
  // point at fraction k along the lead
  at(k) {
    const f = clamp(k, 0, 1) * (this.n - 1), i = Math.min(this.n - 2, Math.floor(f)), t = f - i, a = this.p[i], b = this.p[i + 1];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
}

function trace(ctx, pts, dx = 0, dy = 0) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x + dx, pts[0].y + dy);
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    ctx.quadraticCurveTo(a.x + dx, a.y + dy, (a.x + b.x) / 2 + dx, (a.y + b.y) / 2 + dy);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(l.x + dx, l.y + dy);
}

// a thick lead: cast shadow, dark underside, body, braid and a glint along the top
export function strokeCord(ctx, pts, [body, shade], { width = 7, braid = false } = {}) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(21,19,15,0.07)'; ctx.lineWidth = width + 4; trace(ctx, pts, 0, 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(21,19,15,0.12)'; ctx.lineWidth = width; trace(ctx, pts, 0, 6); ctx.stroke();
  ctx.strokeStyle = shade; ctx.lineWidth = width; trace(ctx, pts); ctx.stroke();
  ctx.strokeStyle = body; ctx.lineWidth = width * 0.68; trace(ctx, pts, -0.4, -0.7); ctx.stroke();
  if (braid) {
    ctx.strokeStyle = shade; ctx.lineWidth = width * 0.62; ctx.setLineDash([1.4, 4.6]); ctx.lineCap = 'butt';
    ctx.globalAlpha = 0.7; trace(ctx, pts); ctx.stroke();
    ctx.setLineDash([]); ctx.lineCap = 'round'; ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(243,239,228,0.55)'; ctx.lineWidth = Math.max(1.2, width * 0.2); trace(ctx, pts, -0.8, -width * 0.24); ctx.stroke();
  ctx.restore();
}

function box(ctx, x, y, w, h, r, fill) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }

// the business end of a lead. (x,y) is where the cable enters; 28px long pointing along `angle`.
// Each vendor has its own pins; they hide inside the socket once seated.
export function drawPlug(ctx, x, y, angle, [body, shade], { pins = 'jack', seated = false, lift = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y + 5 + lift); ctx.rotate(angle);
  box(ctx, 0, -7, seated ? 28 : 32, 14, 6, 'rgba(21,19,15,0.13)');
  ctx.rotate(-angle); ctx.translate(0, -5 - lift); ctx.rotate(angle);

  if (!seated) {
    const metal = ctx.createLinearGradient(0, -7, 0, 7);
    metal.addColorStop(0, '#f4f1e8'); metal.addColorStop(0.5, '#b9b3a3'); metal.addColorStop(1, '#6d685c');
    if (pins === 'round2') { box(ctx, 27, -6, 10, 3.6, 1.8, metal); box(ctx, 27, 2.4, 10, 3.6, 1.8, metal); }
    else if (pins === 'flat3') { for (const py of [-6.5, -1.2, 4.1]) box(ctx, 27, py, 8, 2.4, 0, metal); }
    else if (pins === 'hex') { ctx.beginPath(); ctx.moveTo(27, -4); ctx.lineTo(31, -7); ctx.lineTo(36, -4); ctx.lineTo(36, 4); ctx.lineTo(31, 7); ctx.lineTo(27, 4); ctx.fillStyle = metal; ctx.fill(); ctx.fillStyle = INK; ctx.fillRect(33, -1.5, 3, 3); }
    else if (pins === 'coax') { box(ctx, 27, -6.5, 6, 13, 1.5, metal); box(ctx, 28.5, -4, 5, 8, 1, '#3a362e'); box(ctx, 30, -1.2, 9, 2.4, 1.2, metal); }
    else { box(ctx, 27, -3.5, 9, 7, 1.5, metal); box(ctx, 34, -2.4, 6, 4.8, 2.4, metal); ctx.fillStyle = INK; ctx.fillRect(33, -3.5, 1.6, 7); }
  }
  // strain relief, ribbed
  ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(8, -6.5); ctx.lineTo(8, 6.5); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fillStyle = shade; ctx.fill();
  ctx.fillStyle = 'rgba(243,239,228,0.22)';
  for (const rx of [0, 3, 6]) ctx.fillRect(rx, -5, 1, 10);
  const g = ctx.createLinearGradient(0, -8, 0, 8);
  g.addColorStop(0, body); g.addColorStop(0.55, body); g.addColorStop(1, shade);
  box(ctx, 7, -8, 17, 16, 3.5, g);
  ctx.fillStyle = 'rgba(243,239,228,0.45)'; ctx.fillRect(9, -5.5, 13, 2);
  ctx.fillStyle = shade; for (const rx of [15, 18, 21]) ctx.fillRect(rx, -1, 1.2, 7);
  const c = ctx.createLinearGradient(0, -7, 0, 7);
  c.addColorStop(0, '#f1d99a'); c.addColorStop(0.5, '#c79c3c'); c.addColorStop(1, '#7c5f1c');
  box(ctx, 23, -7, 5, 14, 1.5, c);
  ctx.restore();
}

// an arrow drawn by hand: one curve and two flicks
export function penArrow(ctx, x0, y0, cx, cy, x1, y1, color = PINK) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - cy, x1 - cx);
  ctx.beginPath();
  ctx.moveTo(x1 - 9 * Math.cos(a - 0.5), y1 - 9 * Math.sin(a - 0.5)); ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - 8 * Math.cos(a + 0.55), y1 - 8 * Math.sin(a + 0.55));
  ctx.stroke();
  ctx.restore();
}

// Size the bitmap to the CSS box (DPR 2 at most). `W,H` given: that logical drawing is fitted inside the box,
// centred, or hung from the top when the box runs on below it.
export function fitCanvas(canvas, W, H, top = false) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return null;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const scale = W ? Math.min(w / W, h / H) : 1;
  const ox = W ? (w - W * scale) / 2 : 0, oy = H && !top ? (h - H * scale) / 2 : 0;
  const ctx = canvas.getContext('2d');
  const view = {
    ctx, w, h, dpr, scale, ox, oy,
    begin() { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy); },
    point(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }; },
  };
  return view;
}

// Fixed 1/120s physics, 4 steps a frame at most. Runs only while the canvas is on the current page,
// the tab is visible and nothing is turning or covering it. `busy()` false lets it sleep.
export function frameLoop(canvas, { flip, step, draw, busy = () => true }) {
  const root = document.documentElement, DT = 1 / 120;
  let raf = 0, last = 0, acc = 0, onScreen = true;
  const seen = () => !document.hidden && !root.classList.contains('turning') && !root.classList.contains('door-open')
    && (flip ? flip.pageOf(canvas) === flip.index : true) && onScreen;
  function frame(now) {
    raf = 0;
    if (!seen()) return;
    acc = Math.min(acc + (last ? (now - last) / 1000 : DT), DT * 4);
    last = now;
    for (; acc >= DT; acc -= DT) step(DT, now);
    draw(now);
    if (busy(now) && !raf) raf = requestAnimationFrame(frame); // step() may have woken it already
  }
  const wake = () => { if (!raf && seen()) { last = 0; raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(es => { onScreen = es.at(-1).isIntersecting; wake(); }).observe(canvas);
  addEventListener('flip:change', wake);
  addEventListener('door:open', wake);
  document.addEventListener('visibilitychange', wake);
  return wake;
}

// Pointer handling shared by the canvases with a plug to hold. `hit(pt, touch)` returns what is under the pointer.
// A finger claims a plug only once it has moved 10px more sideways than up or down; anything else scrolls the page.
export function handlePointer(canvas, view, { hit, down, drag, up, hover }) {
  let held = null, prev = null, finger = null;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('touchstart', e => {
    const v = view(), t = e.touches[0];
    finger = v && e.touches.length === 1 && hit(v.point(t), true) ? { x: t.clientX, y: t.clientY, mine: null } : null;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (!finger) return;
    const dx = e.touches[0].clientX - finger.x, dy = e.touches[0].clientY - finger.y;
    if (finger.mine === null && Math.hypot(dx, dy) >= 10) finger.mine = Math.abs(dx) >= Math.abs(dy);
    if (finger.mine) e.preventDefault();
    if (finger.mine !== false) e.stopPropagation(); // keep the page turn off a plug being dragged
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    const v = view();
    if (!v || e.button) return;
    const at = v.point(e), touch = e.pointerType === 'touch', h = hit(at, touch);
    if (!h) return;
    held = { h, id: e.pointerId, x: e.clientX, y: e.clientY, touch, moved: false };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    down(h, at);
  });
  const release = tapped => {
    const { h } = held;
    held = null; canvas.style.cursor = '';
    up(h, tapped);
  };
  canvas.addEventListener('pointermove', e => {
    const v = view();
    if (!v) return;
    const at = v.point(e);
    if (held && e.pointerId === held.id) {
      const dx = e.clientX - held.x, dy = e.clientY - held.y, far = Math.hypot(dx, dy);
      if (held.touch && !held.moved) {
        if (far < 10) return;
        if (Math.abs(dy) > Math.abs(dx)) { release(false); return; }
      }
      held.moved ||= far > 6;
      drag(held.h, at);
    } else if (e.pointerType !== 'touch') {
      canvas.style.cursor = hit(at, false) ? 'grab' : '';
      if (prev) hover?.(at, at.x - prev.x, at.y - prev.y);
    }
    prev = at;
  });
  const end = e => {
    if (held && e.pointerId === held.id) release(!held.moved && e.type === 'pointerup');
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { prev = null; hover?.(null); });
}

// A loose plug comes to the hand: within 90px of the pointer it leans up to 10px its way. Call every step with the
// plug's middle (or null when it is not loose); `at` is the pointer. Returns the eased lean.
export function leanTowards(lean, plug, at, scale) {
  let tx = 0, ty = 0;
  if (plug && at) {
    const dx = at.x - plug.x, dy = at.y - plug.y, d = Math.hypot(dx, dy), reach = 90 / scale;
    if (d < reach && d > 0) { const k = Math.min(d, 10 / scale) / d; tx = dx * k; ty = dy * k; }
  }
  lean.x += (tx - lean.x) * 0.1; lean.y += (ty - lean.y) * 0.1;
  return lean;
}
// the lead as it is drawn while leaning: the further along, the more it gives
export const leaned = (pts, { x, y }) => pts.map((p, i) => { const k = (i / (pts.length - 1)) ** 2; return { x: p.x + x * k, y: p.y + y * k }; });
