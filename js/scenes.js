// The four case pictures: one 6s loop each of the game behind the case, drawn in the game's own look.
// Only the case on screen moves. Clicking a picture is main.js's job (data-game).

const LOOP = 6;
const C = { ink: '#15130F', paper: '#F7F3E8', egg: '#F3EFE4', neon: '#00FF94', pink: '#FF2D78', gold: '#E6B547', gray: '#7E7A70', dim: '#A8A499', line: '#3a362d' };
const mono = s => `500 ${s}px "DM Mono", monospace`;
const hand = s => `700 ${s}px Caveat, cursive`;
const big = s => `400 ${s}px "Bebas Neue", sans-serif`;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - (1 - clamp(k)) ** 3;
// overshoots once, like a plug seating
const swing = k => { k = clamp(k); return 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; };
const rand = i => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };

function text(x, s, px, py, font, color, align = 'left') {
  x.font = font; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
  x.fillText(s, px, py);
}
function box(x, px, py, w, h, color, r = 2) {
  x.fillStyle = color; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill();
}
function dot(x, px, py, r, color) {
  x.fillStyle = color; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
}

/* ---------- 1: six cords find their field; one is wrong, turns pink and drops ---------- */
const MAPS = [['acct_no', 'accountIdentification'], ['avail_bal', 'availableBalance'], ['ledger_bal', 'availableBalance'], ['ccy_cd', 'currency'], ['txn_dt', 'transactionDate'], ['brn_id', 'branchReference']];
const BAD = 2;

function connector(x, w, h, t, lead) {
  const pad = w < 420 ? 8 : clamp(w * 0.035, 10, 28), size = clamp(Math.min(w / 46, h / 19), 12, 13);
  const top = clamp(h * 0.13, 22, 40), rowH = (h - top - pad * 0.6) / MAPS.length, chipH = Math.min(rowH * 0.74, size * 2.5);
  x.font = mono(size);
  const lw = x.measureText('ledger_bal').width + 18, rw = x.measureText('accountIdentification').width + 18;
  const x0 = pad + lw, x1 = w - pad - rw;
  text(x, "THE BANK'S CORE", pad, top * 0.55, mono(12), C.dim);
  text(x, 'UNIFIED API', w - pad, top * 0.55, mono(12), C.dim, 'right');
  MAPS.forEach(([from, to], i) => {
    const y = top + rowH * (i + 0.5), bad = i === BAD;
    const turn = bad ? clamp((t - 3.2) / 0.25) : 0, fall = bad ? clamp((t - 3.8) / 0.6) : 0;
    box(x, pad, y - chipH / 2, lw, chipH, turn ? '#FFE1EB' : C.paper);
    box(x, x1, y - chipH / 2, rw, chipH, turn && !fall ? '#FFE1EB' : C.paper);
    text(x, from, pad + 9, y + 0.5, mono(size), C.ink);
    text(x, to, x1 + 9, y + 0.5, mono(size), C.ink);
    dot(x, x0, y, 3.5, turn ? C.pink : lead);
    dot(x, x1, y, 3.5, C.ink);
    const k = (t - 0.3 - i * 0.34) / 0.6;
    if (k <= 0) return;
    let ex = lerp(x0 + 6, x1, swing(k)), ey = y + Math.sin(clamp(k) * Math.PI) * rowH * 1.1, sag = rowH * 0.22 * (1 + Math.sin(clamp(k) * 9) * (1 - clamp(k)));
    if (fall) {
      ex = lerp(x1, x0 + (x1 - x0) * 0.42, ease(fall));
      ey = lerp(y, h - 8, fall * fall);
      sag = rowH * 1.2 * Math.sin(fall * Math.PI / 2);
    }
    const col = turn ? C.pink : lead;
    x.strokeStyle = col; x.lineWidth = clamp(h / 70, 2.5, 4); x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, y); x.quadraticCurveTo((x0 + ex) / 2, (y + ey) / 2 + sag, ex, ey); x.stroke();
    x.save(); x.translate(ex, ey); x.rotate(fall * 1.1); box(x, -9, -4, 11, 8, fall ? C.pink : C.egg); x.restore();
    if (bad && t > 4.1) {
      x.save(); x.translate((x0 + x1) / 2, y - 1); x.rotate(-0.07); x.globalAlpha *= clamp((t - 4.1) / 0.2);
      const fs = clamp((x1 - x0) / 4.4, 13, size * 1.7);
      x.font = hand(fs); const tw = x.measureText('sent back').width + 12;
      box(x, -tw / 2, -fs * 0.6, tw, fs * 1.2, C.pink, 1);
      text(x, 'sent back', 0, 1, hand(fs), C.egg, 'center');
      x.restore();
    }
  });
}

/* ---------- 2: payments fall by risk score; the hold line catches the ones on the right ---------- */
const RULE = 68;
const PAYS = Array.from({ length: 67 }, (_, i) => {
  const fraud = i % 9 === 4;
  return { fraud, risk: fraud ? (i === 22 ? 61 : 72 + Math.round(26 * rand(i))) : Math.round(96 * rand(i + 50) ** 1.55), at: 0.25 + ((i * 17) % 67) * 0.055 };
});
{ const stack = {}; [...PAYS].sort((a, b) => a.at - b.at).forEach(p => { const b = Math.floor(p.risk / 4); p.bin = b; p.slot = stack[b] = (stack[b] || 0) + 1; }); }
const DEEP = Math.max(...PAYS.map(p => p.slot));

function fraud(x, w, h, t, lead) {
  const px = clamp(w * 0.04, 12, 30), base = h - 26, gw = w - px * 2, bw = gw / 25;
  const lx = px + gw * RULE / 100, drawn = ease(t / 0.7);
  text(x, 'LOW RISK', px, 15, mono(12), C.dim);
  text(x, 'HIGH RISK', w - px, 15, mono(12), C.dim, 'right');
  [0, 25, 50, 75, 99].forEach(v => text(x, String(v), px + gw * v / 100, h - 11, mono(12), C.dim, 'center'));
  x.fillStyle = C.line; x.fillRect(px, base, gw, 1);
  x.save(); x.globalAlpha *= 0.13; x.fillStyle = lead; x.fillRect(lx, 28, w - px - lx, (base - 28) * drawn); x.restore();
  x.fillStyle = lead; x.fillRect(lx - 1.5, 28, 3, (base - 28) * drawn);
  if (drawn > 0.9) text(x, 'HOLD →', lx + 7, 36, mono(12), lead);
  const r = Math.min(bw * 0.44, (base - 40) / DEEP / 2.3, 14);
  for (const p of PAYS) {
    const k = (t - p.at) / 0.55;
    if (k <= 0) continue;
    const cx = px + (p.bin + 0.5) * bw, cy = base - (p.slot - 0.5) * r * 2.3;
    const y = lerp(24, cy, ease(k)), held = p.risk > RULE, landed = k >= 1;
    dot(x, cx, y, r, !landed ? C.egg : held ? (p.fraud ? C.gray : lead) : (p.fraud ? C.pink : C.neon));
    if (landed && p.fraud) {
      x.strokeStyle = C.ink; x.lineWidth = 1.6; x.beginPath();
      const d = r * 0.45;
      x.moveTo(cx - d, y - d); x.lineTo(cx + d, y + d); x.moveTo(cx + d, y - d); x.lineTo(cx - d, y + d); x.stroke();
    }
  }
}

/* ---------- 3: each bank's drop runs Ingest, Bronze, Silver, Gold, Extracts ---------- */
const STAGES = ['INGEST', 'BRONZE', 'SILVER', 'GOLD', 'EXTRACTS'];
const LANES = [{ who: 'US card issuer', col: C.gold, at: 0.2 }, { who: 'EMEA lender', col: null, at: 1.0 }, { who: 'UK neobank', col: C.pink, at: 1.8 }];

function data(x, w, h, t, lead) {
  const px = clamp(w * 0.065, 24, 54), gw = w - px * 2, step = gw / 4;
  const top = 30, rowH = (h - top - 6) / 3;
  STAGES.forEach((s, i) => {
    const sx = px + step * i;
    x.strokeStyle = C.line; x.lineWidth = 1; x.setLineDash([2, 5]);
    x.beginPath(); x.moveTo(sx, top - 4); x.lineTo(sx, h - 6); x.stroke(); x.setLineDash([]);
    text(x, s, sx, 15, mono(12), C.dim, 'center');
  });
  LANES.forEach((l, n) => {
    const y = top + rowH * (n + 0.6), col = l.col || lead, k = clamp((t - l.at) / 3.2);
    const at = k * 4, seg = Math.floor(at);
    // the drop eases into each layer before it moves on
    const f = at - seg, pos = seg + (k < 1 ? f * f * (3 - 2 * f) : 0), dx = px + step * pos;
    x.lineCap = 'round';
    x.strokeStyle = '#2a2722'; x.lineWidth = clamp(rowH * 0.24, 7, 14);
    x.beginPath(); x.moveTo(px, y); x.lineTo(px + gw, y); x.stroke();
    text(x, l.who, px - 4, y - clamp(rowH * 0.34, 14, 22), mono(12), C.egg);
    if (t < l.at) return;
    x.strokeStyle = col; x.lineWidth = 3;
    x.beginPath(); x.moveTo(px, y); x.lineTo(dx, y); x.stroke();
    for (let i = 0; i <= Math.floor(pos + 0.02); i++) {
      const since = t - l.at - i * 0.8, pop = 1 + 0.7 * clamp(1 - since / 0.35);
      dot(x, px + step * i, y, 4.5 * pop, col);
    }
    const r = clamp(rowH * 0.17, 5, 9);
    x.save(); x.shadowColor = col; x.shadowBlur = 14;
    x.fillStyle = C.egg; x.beginPath();
    x.arc(dx, y, r, -Math.PI * 0.72, Math.PI * 0.72); x.lineTo(dx - r * 2.1, y); x.closePath(); x.fill();
    x.restore();
  });
}

/* ---------- 4: tickets pile up, then the webhooks clear them ---------- */
const SLIPS = [['CARD', 'where is my card?'], ['DISPUTE', 'not my charge'], ['LIMIT', 'higher limit?'], ['APP', 'cannot log in'], ['PAYMENT', 'payment missing'], ['CARD', 'declined at till'], ['STATEMENT', 'what is this fee?'], ['KYC', 'ID rejected'], ['APP', 'code never came']];
function support(x, w, h, t, lead) {
  const pad = clamp(w * 0.035, 10, 24);
  const cols = w < 420 ? 2 : 3, sw = cols === 2 ? w * 0.46 : clamp(w * 0.305, 150, 230), sh = cols === 2 ? 34 : clamp(h * 0.22, 38, 62);
  const top = 34, spanX = w - pad * 2 - sw, spanY = h - top - sh - pad * 0.7;
  const came = i => i * 0.22, goes = i => 3.3 + i * 0.16;
  const waiting = SLIPS.filter((_, i) => t >= came(i) && t < goes(i)).length;
  text(x, String(waiting), pad, 19, big(28), waiting ? lead : C.neon);
  x.font = big(28);
  text(x, 'TICKETS WAITING', pad + Math.max(16, x.measureText(String(waiting)).width) + 8, 19, mono(12), C.dim);
  if (t > 3.1) text(x, 'webhooks →', w - pad, 19, hand(19), C.gold, 'right');
  // what the empty queue came to
  const won = clamp((t - 4.7) / 0.4);
  if (won > 0) {
    x.save();
    x.globalAlpha *= won;
    text(x, '-99%', w / 2, h * 0.5, big(clamp(h * 0.42, 64, 150)), C.neon, 'center');
    text(x, 'first response time', w / 2, h * 0.5 + clamp(h * 0.27, 42, 92), hand(cols === 2 ? 20 : 26), C.gold, 'center');
    x.restore();
  }
  SLIPS.forEach(([kind, ask], i) => {
    const k = (t - came(i)) / 0.3, gone = clamp((t - goes(i)) / 0.35);
    if (k <= 0 || gone >= 1) return;
    // loose columns, filled out of order
    const cell = (i * 4) % 9, gx = cell % cols, gy = (cell / cols) | 0;
    const sx = pad + spanX * (gx / (cols - 1)) + (rand(i) - 0.5) * 14, sy = top + spanY * (gy / (Math.ceil(9 / cols) - 1)) + (rand(i + 9) - 0.5) * 2;
    x.save();
    x.translate(sx + sw / 2 + gone * gone * 90, sy + sh / 2);
    x.rotate((rand(i + 3) - 0.5) * 0.08);
    const s = lerp(0.6, 1, swing(k));
    x.scale(s, s);
    x.globalAlpha *= clamp(k * 2) * (1 - gone);
    box(x, -sw / 2 + 3, -sh / 2 + 4, sw, sh, 'rgba(0,0,0,0.35)');
    box(x, -sw / 2, -sh / 2, sw, sh, gone ? C.neon : C.paper);
    box(x, -sw / 2, -sh / 2, 4, sh, lead, 0);
    // phones have room for the question only
    if (cols === 3) text(x, kind, -sw / 2 + 12, -sh * 0.2, mono(12), C.ink);
    text(x, ask, -sw / 2 + 12, cols === 3 ? sh * 0.22 : 0, `500 12px Inter, sans-serif`, '#3a372f');
    x.restore();
  });
}

// the still is the moment each story is clearest
const SCENES = { connector: [connector, 4.8], fraud: [fraud, 5.2], data: [data, 3.6], support: [support, 3.2] };

export function initScenes({ flip, reduceMotion } = {}) {
  const scenes = [...document.querySelectorAll('.case-scene')].map(holder => {
    const cv = holder.querySelector('canvas'), pair = SCENES[holder.dataset.game];
    return cv && pair ? { cv, holder, paint: pair[0], still: pair[1], seen: false, t0: 0, lead: null } : null;
  }).filter(Boolean);
  if (!scenes.length) return;

  // a lead as dark as the ground is drawn in its own ink colour instead
  function leadOf(s) {
    const css = getComputedStyle(s.holder);
    const lead = css.getPropertyValue('--lead').trim() || C.neon;
    const hex = lead.match(/^#([0-9a-f]{6})$/i);
    const dark = hex && [0, 2, 4].every(i => parseInt(hex[1].slice(i, i + 2), 16) < 60);
    return dark ? css.getPropertyValue('--lead-ink').trim() || C.neon : lead;
  }

  function draw(s, t) {
    const w = s.cv.clientWidth, h = s.cv.clientHeight;
    if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2), x = s.cv.getContext('2d');
    if (s.cv.width !== Math.round(w * d) || s.cv.height !== Math.round(h * d)) { s.cv.width = Math.round(w * d); s.cv.height = Math.round(h * d); }
    s.lead ||= leadOf(s);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = C.ink; x.fillRect(0, 0, w, h);
    // the loop breathes out and in at its seam
    x.globalAlpha = reduceMotion ? 1 : clamp(t / 0.3) * clamp((LOOP - t) / 0.3);
    // a big screen gets the same picture, larger, not the same type in more space
    const k = clamp(Math.min(h / 230, w / 560), 1, 1.6);
    x.scale(k, k);
    s.paint(x, w / k, h / k, t, s.lead);
  }

  const live = () => !reduceMotion && !document.hidden && scenes.find(s => s.seen &&
    s.holder.closest('.case')?.classList.contains('is-active') !== false &&
    (!flip || flip.page().contains(s.cv)));

  let raf = 0, current = null;
  function frame(now) {
    const s = live();
    if (s !== current) { if (current) draw(current, current.still); current = s; if (s) s.t0 = now; }
    if (!s) { raf = 0; return; }
    draw(s, (Math.max(0, now - s.t0) / 1000) % LOOP);
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const stills = () => scenes.forEach(s => { if (s !== current) draw(s, s.still); });

  const io = new IntersectionObserver(entries => {
    for (const e of entries) scenes.find(s => s.cv === e.target).seen = e.isIntersecting;
    wake();
  });
  const ro = new ResizeObserver(entries => {
    for (const e of entries) { const s = scenes.find(sc => sc.cv === e.target); if (s !== current) draw(s, s.still); }
  });
  scenes.forEach(s => { io.observe(s.cv); ro.observe(s.cv); });

  addEventListener('case:change', wake);
  addEventListener('flip:change', () => { stills(); wake(); });
  // a page about to turn up is photographed: give it its pictures first
  addEventListener('flip:prepare', stills);
  document.addEventListener('visibilitychange', wake);
  document.fonts?.ready.then(stills);
}
