// Page 5, "Has he done ____?". Searches his record and quotes it; a pasted job gets a fit score.
// The engine and the record are only fetched once the page is opened.

import { LEADS, strokeCord, drawPlug } from './cord.js';

const EXAMPLES = ['fraud rules', 'Kafka', 'AI agents'];
// the record says "led 8 engineers", never "leadership"; Visa is also a travel visa, and REST is also a word
const LED = /\b(people|team) (manage\w*|lead\w*)|\bleadership\b|\bmanaged? (people|a team|teams|engineers)/i;
const STORE = 'pa-ask';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isJob = text => text.length >= 240 || text.split('\n').filter(l => l.trim()).length >= 3;
const queryWords = q => q.split(/[^\p{L}\p{N}+#]+/u).filter(w => w.length > 2 && !/^(has|have|done|with|and|the|for|any)$/i.test(w));

// up to three lines from the record for a short question; also what tests/ask.test.mjs holds every term to
export function quotes(engine, data, text) {
  // the engine reads "Forward-deployed" as one unknown word
  const q = LED.test(text) ? 'led a team' : /^visa$/i.test(text) ? 'card issuance Mastercard Visa' : /\bREST\b/.test(text) ? 'API design' : text.replace(/(\p{L})-(?=\p{L})/gu, '$1 ');
  const words = queryWords(q).map(w => w.toLowerCase());
  // a list of tools only counts when it names what was asked
  const hits = engine.searchEvidence(data, q, 60).filter(h => !(h.kind === 'project' && h.quote.startsWith('Built with') && !words.some(w => h.quote.toLowerCase().includes(w))));
  // what he did in a case or a role comes before a list that merely names it
  const isList = h => h.kind === 'skill' || h.quote.startsWith('Built with');
  const tier = h => isList(h) ? 2 : h.kind === 'case' || h.kind === 'role' ? 0 : 1;
  const floor = ((hits.find(h => !isList(h)) || hits[0])?.score || 0) * 0.6;
  const seen = new Set();
  const ranked = hits.filter(h => {
    const start = h.quote.slice(0, 40).toLowerCase();
    if (h.score < floor || seen.has(start)) return false;
    seen.add(start);
    return true;
  }).sort((a, b) => tier(a) - tier(b));
  // one quote per case while there is anything else to show
  const cases = new Set(), first = [], rest = [];
  for (const h of ranked) {
    if (h.kind !== 'case') first.push(h);
    else (cases.has(h.id) ? rest : first).push(h), cases.add(h.id);
  }
  return [...first, ...rest].slice(0, 3);
}

// "3 gaps · years, degree, language": hard checks first, then lines with nothing behind them, then thin ones
function gapLine(engine, fit) {
  const n = engine.gapCount(fit), g = engine.gapParts(fit);
  const names = [...new Set([...g.failed.map(h => h.type), ...g.none.map(u => clip(u.text)), ...g.thin.map(t => t.label)])].slice(0, 3);
  return { n: `${n} gap${n === 1 ? '' : 's'}`, names: names.join(', ') };
}
const clip = s => s.length > 34 ? `${s.slice(0, s.lastIndexOf(' ', 32))} …` : s;

export function initAsk({ flip, reduceMotion } = {}) {
  const root = document.getElementById('ask');
  const input = document.getElementById('askInput');
  const out = document.getElementById('askOut');
  if (!root || !input || !out) return;
  const cord = makeCord(document.getElementById('askCord'), reduceMotion);

  let loading;
  const load = () => loading ||= Promise.all([
    import('./career-engine.js'),
    fetch(new URL('../data/career.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
  ]).catch(e => { loading = null; throw e; });

  // the blank grows with what is in it
  const grow = () => { input.style.height = 'auto'; if (input.scrollHeight) input.style.height = `${input.scrollHeight}px`; };

  // measured again once its own face is in, so the first keystroke moves nothing
  document.fonts?.ready.then(grow);

  let timer, run = 0;
  async function answer() {
    const text = input.value.trim(), mine = ++run;
    if (text.length < 2) { out.innerHTML = ''; cord.set('rest'); return; }
    let engine, data;
    try { [engine, data] = await load(); } catch {
      if (mine === run) out.innerHTML = '<p class="ask-none">His record did not load. Reload the page.</p>';
      return;
    }
    if (mine !== run) return;
    if (isJob(text)) showFit(engine, engine.fitFor(data, text), text);
    else showQuotes(quotes(engine, data, text), data, text);
  }

  function showQuotes(hits, data, q) {
    if (!hits.length) {
      cord.set('slack');
      out.innerHTML = '<p class="ask-none">Nothing on his record for that.</p><a class="ask-direct" href="#contact">Ask him directly <span aria-hidden="true">→</span></a>';
      return;
    }
    cord.set('live');
    const words = queryWords(q);
    const re = words.length ? new RegExp(`\\b(${words.map(w => w.replace(/[+]/g, '\\$&')).join('|')})`, 'gi') : null;
    const mark = s => re ? s.split(re).map((part, i) => i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join('') : esc(s);
    out.innerHTML = `<ul class="ask-hits">${hits.map((h, i) => {
      const inner = `<q>${mark(window180(h.quote, re))}</q><span class="ask-src">${esc(h.title.replace(/^Skills: /, ''))}</span>`;
      const link = linkFor(h, data);
      return `<li style="--i:${i}">${link ? `<a ${link}>${inner}</a>` : `<div>${inner}</div>`}</li>`;
    }).join('')}</ul>`;
  }

  function showFit(engine, fit, text) {
    let body;
    if (fit.score == null) body = `<p class="ask-none">${esc(fit.message)}</p>`;
    else {
      const gaps = gapLine(engine, fit);
      const detail = fit.family.in_scope
        ? `<ol class="ask-matches">${fit.matches.slice(0, 3).map(m => `<li><b>${esc(m.label)}</b>${m.evidence[0] ? `<q>${esc(window180(m.evidence[0].quote))}</q>` : ''}</li>`).join('')}</ol>`
        : `<p class="ask-family">${esc(fit.family.message)}</p>`;
      body = `<div class="ask-score"><strong>${fit.score}</strong><span class="ask-band">${fit.family.in_scope ? `${esc(fit.band)} fit` : 'Not his field'}</span><span class="ask-gaps">${gaps.n}${gaps.names ? `<span> · ${esc(gaps.names)}</span>` : ''}</span></div>
        <div class="ask-detail">${detail}<button type="button" class="ask-more">See every line <span aria-hidden="true">→</span></button></div>`;
    }
    cord.set(fit.score == null ? 'slack' : 'live');
    out.innerHTML = `<div class="ask-fit">${body}</div>`;
    out.querySelector('.ask-more')?.addEventListener('click', () => {
      try { sessionStorage.setItem('pa-jd', text); } catch { /* storage blocked: for/ opens empty */ }
      location.href = 'for/';
    });
  }

  // coming back from for/ or a reload finds the blank as it was left
  const keep = () => { try { sessionStorage.setItem(STORE, input.value); } catch { /* storage blocked */ } };
  try { input.value = sessionStorage.getItem(STORE) || input.value; } catch { /* storage blocked */ }
  let owed = !!input.value.trim();
  root.classList.toggle('is-job', isJob(input.value));

  input.addEventListener('input', () => {
    stopTyping();
    keep();
    const job = isJob(input.value);
    root.classList.toggle('is-job', job);
    grow();
    clearTimeout(timer);
    timer = setTimeout(answer, 250);
  });
  input.addEventListener('focus', () => { stopTyping(); load().catch(() => {}); });
  input.addEventListener('blur', () => rotate());
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || isJob(input.value)) return;
    e.preventDefault();
    clearTimeout(timer);
    answer();
  });

  // the toolkit terms fill the blank
  root.closest('section, #sec-skills')?.addEventListener('click', e => {
    const term = e.target.closest('.ask-term');
    if (!term) return;
    stopTyping();
    input.value = term.dataset.q;
    keep();
    root.classList.remove('is-job');
    grow();
    clearTimeout(timer);
    // the terms step aside for the answer: a keyboard user is carried to it
    answer().then(() => { if (!e.detail) out.focus({ preventScroll: true }); });
    const top = input.getBoundingClientRect().top;
    if (top < 80 || top > innerHeight * 0.6) root.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  });

  /* ---------- a mouse or the keyboard on a term tries it on in the blank ---------- */
  const blank = input.parentElement;
  const ghost = blank.appendChild(document.createElement('span'));
  ghost.className = 'ask-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.hidden = true;
  function tryOn(term) {
    ghost.hidden = !term;
    blank.classList.toggle('ghosting', !!term);
    if (!term) return;
    ghost.textContent = term.dataset.q;
    ghost.style.fontSize = '';
    // a long term is set smaller, so it stays on the one line
    const over = ghost.scrollWidth / ghost.clientWidth;
    if (over > 1) ghost.style.fontSize = `${parseFloat(getComputedStyle(ghost).fontSize) / over}px`;
  }
  const terms = root.querySelector('.ask-terms');
  const termAt = e => !isJob(input.value) && e.target.closest('.ask-term');
  terms?.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') tryOn(termAt(e)); });
  terms?.addEventListener('pointerleave', () => tryOn(null));
  terms?.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) tryOn(termAt(e)); });
  terms?.addEventListener('focusout', () => tryOn(null));
  terms?.addEventListener('click', () => tryOn(null));

  /* ---------- the blank types its own examples while nobody is using it ---------- */
  let typing = 0, example = 0, visible = false;
  input.placeholder = EXAMPLES[0];
  const stopTyping = () => { clearTimeout(typing); typing = 0; };
  function rotate() {
    stopTyping();
    if (reduceMotion || !visible || input.value || document.activeElement === input) return;
    typing = setTimeout(() => {
      const word = EXAMPLES[example = (example + 1) % EXAMPLES.length];
      let n = 0;
      const step = () => {
        input.placeholder = word.slice(0, ++n);
        if (n < word.length) typing = setTimeout(step, 70);
        else rotate();
      };
      step();
    }, 2200);
  }

  function show(on) {
    visible = on;
    if (on) { load().catch(() => {}); grow(); cord.size(); rotate(); if (owed) { owed = false; answer(); } }
    else stopTyping();
  }
  if (flip) {
    addEventListener('flip:change', e => show(e.detail.page.contains(root)));
    // measured before the page is photographed for the turn
    addEventListener('flip:prepare', () => { grow(); cord.size(); });
    if (flip.page().contains(root)) show(true);
  } else new IntersectionObserver(([e]) => show(e.isIntersecting)).observe(root);
  document.addEventListener('visibilitychange', () => document.hidden ? stopTyping() : rotate());
}

// long record lines are cut to the part around the word that matched
function window180(line, re) {
  if (line.length <= 190) return line;
  const at = re ? Math.max(0, line.search(new RegExp(re.source, 'i'))) : 0;
  let a = Math.max(0, at - 90);
  if (a) a = line.indexOf(' ', a) + 1;
  let b = Math.min(line.length, a + 180);
  if (b < line.length) b = line.lastIndexOf(' ', b);
  return `${a ? '… ' : ''}${line.slice(a, b)}${b < line.length ? ' …' : ''}`;
}

// a hit links to where the record is told on this site, else to the project itself
function linkFor(hit, data) {
  if (hit.kind === 'project' && document.getElementById(`p-${hit.id}`)) return `href="#p-${esc(hit.id)}"`;
  const home = data.profile.links.portfolio;
  if (!hit.url || hit.url === home) return '';
  if (hit.url.startsWith(`${home}#`)) {
    const hash = hit.url.slice(home.length);
    return hash === '#sec-skills' ? '' : `href="${esc(hash)}"`;
  }
  return /^https:\/\//.test(hit.url) ? `href="${esc(hit.url)}" target="_blank" rel="noopener"` : '';
}

/* ---------- the cable under the blank: taut at rest, a pulse on an answer, unplugged and slack on none ---------- */
function makeCord(holder, reduceMotion) {
  if (!holder) return { set() {}, size() {} };
  // the same lead as page 1, so it is drawn, not traced in SVG
  const cv = document.createElement('canvas');
  cv.id = holder.id;
  cv.setAttribute('aria-hidden', 'true');
  holder.replaceWith(cv);
  const x = cv.getContext('2d');

  const Y = 20, H = 76;
  let w = 0, slack = 0, goal = 0, v = 0, pulse = -1, raf = 0, last = 0;
  function socket(px) {
    x.fillStyle = '#C9C4B6'; x.beginPath(); x.arc(px, Y, 11, 0, 7); x.fill();
    x.fillStyle = '#0A0907'; x.beginPath(); x.arc(px, Y, 7, 0, 7); x.fill();
  }
  function draw() {
    if (!w) return;
    x.clearRect(0, 0, w, H);
    const seated = slack < 0.04, sag = 5 + slack * 24;
    const ex = w - 40 - slack * 56, ey = Y + slack * 32;
    const at = t => ({ x: 38 + (ex - 38) * t, y: Y + (ey - Y) * t + 4 * sag * t * (1 - t) });
    const lead = goal ? LEADS.gray : LEADS.neon;
    socket(12); socket(w - 12);
    strokeCord(x, Array.from({ length: 13 }, (_, i) => at(i / 12)), lead, { width: 8 });
    drawPlug(x, 38, Y, Math.PI, lead, { seated: true });
    drawPlug(x, ex, ey, slack * 1.1, goal ? LEADS.pink : lead, { seated });
    if (pulse >= 0) {
      const p = at(pulse);
      x.save(); x.shadowColor = LEADS.neon[0]; x.shadowBlur = 12; x.fillStyle = '#F3EFE4';
      x.beginPath(); x.arc(p.x, p.y, 6, 0, 7); x.fill(); x.restore();
    }
  }
  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    v += ((goal - slack) * 120 - v * 11) * dt;
    slack += v * dt;
    if (pulse >= 0) { pulse += dt / 0.45; if (pulse > 1) pulse = -1; }
    const moving = pulse >= 0 || Math.abs(v) > 0.01 || Math.abs(goal - slack) > 0.002;
    if (!moving) slack = goal;
    draw();
    raf = moving ? requestAnimationFrame(tick) : 0;
  }
  function size() {
    w = cv.clientWidth;
    if (!w) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(w * d); cv.height = H * d;
    x.setTransform(d, 0, 0, d, 0, 0);
    draw();
  }
  new ResizeObserver(size).observe(cv);
  return {
    size,
    set(state) {
      goal = state === 'slack' ? 1 : 0;
      cv.dataset.state = state;
      if (reduceMotion) { slack = goal; pulse = -1; draw(); return; }
      if (state === 'live') pulse = 0;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
  };
}
