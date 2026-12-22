// Page 5, "Has he done ____?". Searches his record and quotes it; a pasted job gets a fit score.
// The engine and the record are only fetched once the page is opened.

const EXAMPLES = ['chargebacks', 'Kafka', 'MCP servers'];
const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isJob = text => text.length >= 240 || text.split('\n').filter(l => l.trim()).length >= 3;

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
    if (isJob(text)) showFit(engine.fitFor(data, text), text);
    else showQuotes(engine.searchEvidence(data, text, 3), data, text);
  }

  function showQuotes(hits, data, q) {
    if (!hits.length) {
      cord.set('slack');
      out.innerHTML = '<p class="ask-none">Nothing on his record for that.</p>';
      return;
    }
    cord.set('live');
    const words = q.split(/[^\p{L}\p{N}+#]+/u).filter(w => w.length > 2 && !/^(has|have|done|with|and|the|for|any)$/i.test(w));
    const re = words.length ? new RegExp(`\\b(${words.map(w => w.replace(/[+]/g, '\\$&')).join('|')})`, 'gi') : null;
    const mark = s => re ? s.split(re).map((part, i) => i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join('') : esc(s);
    out.innerHTML = `<ul class="ask-hits">${hits.map((h, i) => {
      const inner = `<q>${mark(window180(h.quote, re))}</q><span class="ask-src">${esc(h.title.replace(/^Skills: /, ''))}</span>`;
      const link = linkFor(h, data);
      return `<li style="--i:${i}">${link ? `<a ${link}>${inner}</a>` : `<div>${inner}</div>`}</li>`;
    }).join('')}</ul>`;
  }

  function showFit(fit, text) {
    let body;
    if (fit.score == null) body = `<p class="ask-none">${esc(fit.message)}</p>`;
    else {
      const gaps = fit.gaps.length;
      const detail = fit.family.in_scope
        ? `<ol class="ask-matches">${fit.matches.slice(0, 3).map(m => `<li><b>${esc(m.label)}</b>${m.evidence[0] ? `<q>${esc(window180(m.evidence[0].quote))}</q>` : ''}</li>`).join('')}</ol>`
        : `<p class="ask-family">${esc(fit.family.message)}</p>`;
      body = `<div class="ask-score"><strong>${fit.score}</strong><span class="ask-band">${esc(fit.band)} fit</span><span class="ask-gaps">${gaps} gap${gaps === 1 ? '' : 's'}</span></div>
        <div class="ask-detail">${detail}<button type="button" class="ask-more">See every line <span aria-hidden="true">→</span></button></div>`;
    }
    cord.set(fit.score == null ? 'slack' : 'live');
    out.innerHTML = `<div class="ask-fit">${body}</div>`;
    out.querySelector('.ask-more')?.addEventListener('click', () => {
      try { sessionStorage.setItem('pa-jd', text); } catch { /* storage blocked: for/ opens empty */ }
      location.href = 'for/';
    });
  }

  input.addEventListener('input', () => {
    stopTyping();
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
    root.classList.remove('is-job');
    grow();
    clearTimeout(timer);
    answer();
    const top = input.getBoundingClientRect().top;
    if (top < 80 || top > innerHeight * 0.6) root.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  });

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
    if (on) { load().catch(() => {}); grow(); cord.size(); rotate(); }
    else stopTyping();
  }
  if (flip) {
    addEventListener('flip:change', e => show(e.detail.page.contains(root)));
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
function makeCord(svg, reduceMotion) {
  if (!svg) return { set() {}, size() {} };
  const el = (tag, attrs) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
    return n;
  };
  svg.setAttribute('aria-hidden', 'true');
  const jack = () => el('circle', { r: 9, class: 'cord-jack' });
  const left = jack(), right = jack();
  const line = el('path', { class: 'cord-line' });
  const plug = el('rect', { width: 26, height: 16, rx: 4, class: 'cord-plug' });
  const bead = el('circle', { r: 6, class: 'cord-bead' });

  const Y = 12;
  let w = 0, slack = 0, goal = 0, v = 0, pulse = -1, raf = 0, last = 0;
  function draw() {
    if (!w) return;
    const ex = w - 12 - slack * 64, ey = Y + slack * 46, sag = 5 + slack * 30;
    line.setAttribute('d', `M12 ${Y} Q ${(12 + ex) / 2} ${(Y + ey) / 2 + sag * 2} ${ex} ${ey}`);
    plug.setAttribute('transform', `translate(${ex - 13} ${ey - 8}) rotate(${slack * 62} 13 8)`);
    left.setAttribute('cx', 12); left.setAttribute('cy', Y);
    right.setAttribute('cx', w - 12); right.setAttribute('cy', Y);
    bead.style.display = pulse < 0 ? 'none' : '';
    if (pulse >= 0) {
      const t = pulse;
      bead.setAttribute('cx', 12 + (ex - 12) * t);
      bead.setAttribute('cy', Y + (ey - Y) * t + 4 * sag * t * (1 - t));
    }
  }
  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    v += ((goal - slack) * 120 - v * 11) * dt;
    slack += v * dt;
    if (pulse >= 0) { pulse += dt / 0.7; if (pulse > 1) pulse = -1; }
    const moving = pulse >= 0 || Math.abs(v) > 0.01 || Math.abs(goal - slack) > 0.002;
    if (!moving) slack = goal;
    draw();
    raf = moving ? requestAnimationFrame(tick) : 0;
  }
  const size = () => { w = svg.clientWidth; draw(); };
  new ResizeObserver(size).observe(svg);
  return {
    size,
    set(state) {
      goal = state === 'slack' ? 1 : 0;
      svg.dataset.state = state;
      if (reduceMotion) { slack = goal; pulse = -1; draw(); return; }
      if (state === 'live') pulse = 0;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
  };
}
