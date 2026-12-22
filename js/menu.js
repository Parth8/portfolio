// Moving about on a phone: a sheet of page names behind the button in the top bar. Also the one rule for anything
// opened over the page (this sheet, the receipt, a game): the Back button closes it.

export const PAGES = [
  ['sec-hero', 'Hello'],
  ['sec-numbers', 'Impact'],
  ['sec-work', 'Work'],
  ['sec-experience', 'Journey'],
  ['sec-skills', 'Ask'],
  ['sec-built', 'Built'],
  ['sec-writings', 'Thinking'],
  ['contact', 'Say hi'],
];

/* ---------- Back closes what is open ---------- */
const open = []; // close functions, newest last
let skip = 0;    // Back presses we made ourselves
// registered as this module loads, so it runs before the page turner's own popstate
addEventListener('popstate', e => {
  if (skip) skip -= 1;
  else if (open.length) open.pop()();
  else return;
  e.stopImmediatePropagation();
});
// Call when something opens. Call the returned function when it closes by other means; pass true if the visit is
// moving on, so the history entry stays for the destination to take.
export function holdBack(close) {
  history.pushState(null, '');
  open.push(close);
  return keep => {
    const i = open.indexOf(close);
    if (i < 0) return; // Back closed it
    open.splice(i, 1);
    if (!keep) { skip += 1; history.back(); }
  };
}

// games open as a <dialog>
const dialogs = new Map();
new MutationObserver(changes => {
  for (const { target: d } of changes) {
    if (d.nodeName !== 'DIALOG') continue;
    if (d.open && !dialogs.has(d)) dialogs.set(d, holdBack(() => d.close()));
    else if (!d.open && dialogs.has(d)) { dialogs.get(d)(false); dialogs.delete(d); }
  }
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });

/* ---------- the sheet ---------- */
export function initMenu({ flip = null } = {}) {
  const button = document.querySelector('.nav-menu');
  if (!button) return;
  const root = document.documentElement;
  const name = button.querySelector('.nm-name');
  const home = name?.textContent;

  const sheet = document.createElement('div');
  sheet.className = 'menu-sheet';
  sheet.id = 'menuSheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Pages');
  sheet.inert = true;
  sheet.innerHTML = `<ul>${PAGES.map(([id, title]) => `<li><a href="#${id}">${title}</a></li>`).join('')}</ul>
    <p><a href="resume/Parth_Aggarwal_Resume.pdf" target="_blank" rel="noopener">Resume ↗</a><a href="mailto:8parthaggarwal1999@gmail.com?subject=Let's%20talk">Email</a></p>`;
  document.body.append(sheet);
  button.setAttribute('aria-controls', sheet.id);

  let release = null, behind = [];
  const isOpen = () => sheet.classList.contains('open');
  function show() {
    const at = flip?.index ?? 0;
    sheet.querySelectorAll('li a').forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    sheet.classList.add('open');
    sheet.inert = false;
    root.classList.add('menu-open');
    button.setAttribute('aria-expanded', 'true');
    behind = [...document.querySelectorAll('.flipbook, .pager')].filter(el => !el.inert);
    behind.forEach(el => { el.inert = true; });
    sheet.querySelector('[aria-current]')?.focus({ preventScroll: true });
    release = holdBack(hide);
  }
  function hide(keep) {
    if (!isOpen()) return;
    release?.(keep === true);
    sheet.classList.remove('open');
    sheet.inert = true;
    root.classList.remove('menu-open');
    button.setAttribute('aria-expanded', 'false');
    behind.forEach(el => { el.inert = false; });
    if (keep !== true) button.focus({ preventScroll: true });
  }

  button.addEventListener('click', () => (isOpen() ? hide() : show()));
  // anything else in the top bar closes the sheet too
  document.querySelector('.topnav')?.addEventListener('click', e => { if (!button.contains(e.target) && e.target.closest('a, button')) hide(true); }, true);
  sheet.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    const id = a.getAttribute('href');
    if (!id.startsWith('#')) return;
    e.preventDefault(); e.stopPropagation();
    hide(true);
    const el = document.getElementById(id.slice(1));
    if (flip) flip.reveal(el);
    else { history.replaceState(null, '', id); el?.scrollIntoView(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  matchMedia('(min-width:901px)').addEventListener('change', e => { if (e.matches) hide(); });

  // past page one the button says where you are (data-page turns over halfway through a page turn)
  new MutationObserver(() => {
    const i = +root.dataset.page || 0;
    if (name) name.textContent = i ? PAGES[i][1] : home;
    button.classList.toggle('on-page', i > 0);
  }).observe(root, { attributes: true, attributeFilter: ['data-page'] });
}
