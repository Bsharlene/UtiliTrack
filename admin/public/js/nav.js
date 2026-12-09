// Side menu and top bar shared by every admin page.
import { auth, signOut, db, collection, getDocs } from './firebase.js';
import { clearAdminCache } from './auth-guard.js';

// Simple inline icons (no icon library needed).
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  dashboard: svg('<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>'),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>'),
  records: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'),
  rates: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  notices: svg('<path d="M3 10v4l11 5V5z"/><path d="M14 8a4 4 0 0 1 0 8M6 15l1.5 5h3L9 16"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  logout: svg('<path d="M15 4h4v16h-4M10 16l4-4-4-4M14 12H4"/>'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  chevron: svg('<path d="m6 9 6 6 6-6"/>'),
  bolt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  drop: svg('<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>'),
  home: svg('<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  key: svg('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>'),
  door: svg('<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18"/><circle cx="15" cy="12" r="1"/>'),
  bill: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>'),
  alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
};

/** Light/dark switch. Clicks are handled by js/theme.js (data-theme-toggle). */
export const themeToggleHtml = (extraClass = '') => `
  <button type="button" class="icon-btn theme-toggle ${extraClass}" data-theme-toggle aria-pressed="false" aria-label="Switch theme">
    <span class="t-sun">${ICONS.sun}</span><span class="t-moon">${ICONS.moon}</span>
  </button>`;

const LINKS = [
  ['dashboard.html', 'Dashboard', 'dashboard'],
  ['users.html', 'Users', 'users'],
  ['records.html', 'Records & Usage', 'records'],
  ['rates.html', 'Default Rates', 'rates'],
  ['notices.html', 'Notices', 'notices'],
];

const initials = (s) => String(s || 'A').trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'A';

async function logout() {
  clearAdminCache();
  await signOut(auth);
  window.location.replace('index.html');
}

export function renderNav(profile) {
  const here = window.location.pathname.split('/').pop() || 'dashboard.html';
  const current = LINKS.find(([href]) => here === href || here === href.replace('.html', ''));
  const name = profile?.name || 'Admin';
  const email = profile?.email || '';
  const nav = document.getElementById('nav');
  nav.setAttribute('aria-label', 'Main menu');
  nav.innerHTML = `
    <a class="brand" href="dashboard.html" aria-label="UtiliTrack dashboard">
      ${"<"}img src="img/logo.png" alt="UtiliTrack logo">
      <div><div class="word">UtiliTrack</div><div class="tag">Admin · Billing &amp; tracking</div></div>
    </a>
    <div class="nav-label">Menu</div>
    ${LINKS.map(([href, label, icon]) => `
      <a href="${href}" class="nav-link ${current && current[0] === href ? 'active' : ''}" ${current && current[0] === href ? 'aria-current="page"' : ''}>${ICONS[icon]}<span>${label}</span></a>`).join('')}
    <div class="nav-foot">
      <div class="profile-chip">
        <div class="avatar">${escapeHtml(initials(name))}</div>
        <div class="who"><b>${escapeHtml(name)}</b><span>${escapeHtml(email)}</span></div>
      </div>
      <button id="logout" class="w3-button w3-border w3-round w3-block w3-small" style="margin-top:10px">${ICONS.logout} Log out</button>
    </div>`;
  document.getElementById('logout').onclick = logout;

  // Top bar: menu button (phones), breadcrumb, notifications and profile menu.
  const main = document.querySelector('.main');
  const old = main.querySelector('.topbar');
  if (old) old.remove();
  const bar = document.createElement('header');
  bar.className = 'appbar';
  bar.innerHTML = `
    <button id="menuToggle2" class="icon-btn" aria-label="Open menu">${ICONS.menu}</button>
    <div class="crumb">Admin / <b>${current ? current[1] : 'Page'}</b></div>
    <div class="spacer"></div>
    ${themeToggleHtml()}
    <div class="rel">
      <button id="bellBtn" class="icon-btn" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">${ICONS.bell}<span id="bellDot" class="dot" hidden></span></button>
      <div id="bellMenu" class="dropdown" role="menu">
        <div class="head">Notifications</div>
        <div id="bellList"><div class="note muted">Loading…</div></div>
      </div>
    </div>
    <div class="rel">
      <button id="profileBtn" class="menu-btn" aria-haspopup="true" aria-expanded="false">
        <span class="avatar">${escapeHtml(initials(name))}</span><span class="name">${escapeHtml(name)}</span>${ICONS.chevron}
      </button>
      <div id="profileMenu" class="dropdown" role="menu">
        <div class="head"><b>${escapeHtml(name)}</b><br><span class="muted w3-small">${escapeHtml(email)}</span></div>
        <a href="rates.html" role="menuitem">${ICONS.rates} Default rates</a>
        <a href="notices.html" role="menuitem">${ICONS.notices} Notices</a>
        <button class="item" data-theme-toggle role="menuitem">${ICONS.moon} Light / dark mode</button>
        <button class="item" id="logout2" role="menuitem">${ICONS.logout} Log out</button>
      </div>
    </div>`;
  main.prepend(bar);
  document.getElementById('logout2').onclick = logout;
  window.UtiliTheme?.sync();

  const pairs = [['bellBtn', 'bellMenu'], ['profileBtn', 'profileMenu']];
  const closeAll = () => pairs.forEach(([b, m]) => {
    document.getElementById(m).classList.remove('open');
    document.getElementById(b).setAttribute('aria-expanded', 'false');
  });
  pairs.forEach(([b, m]) => {
    document.getElementById(b).addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = document.getElementById(m);
      const willOpen = !menu.classList.contains('open');
      closeAll();
      if (willOpen) { menu.classList.add('open'); e.currentTarget.setAttribute('aria-expanded', 'true'); }
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.dropdown')) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeAll(); nav.classList.remove('open'); } });

  const toggle = () => nav.classList.toggle('open');
  document.getElementById('menuToggle2').onclick = (e) => { e.stopPropagation(); toggle(); };
  const t1 = document.getElementById('menuToggle');
  if (t1) t1.onclick = toggle;
  main.addEventListener('click', (e) => { if (!e.target.closest('#menuToggle2')) nav.classList.remove('open'); });

  document.querySelectorAll('[data-ico]').forEach((el) => { if (ICONS[el.dataset.ico]) el.innerHTML = ICONS[el.dataset.ico]; });
  loadNotifications();
}

// Bell: new sign-ups in the last 7 days and notices still in draft.
async function loadNotifications() {
  const list = document.getElementById('bellList');
  const dot = document.getElementById('bellDot');
  const draw = (items) => {
    if (items.length) { dot.hidden = false; dot.textContent = items.length > 9 ? '9+' : String(items.length); }
    list.innerHTML = items.length
      ? items.slice(0, 8).map((i) => `<a class="note" href="${i.href}">${i.html}</a>`).join('')
      : '<div class="note muted">You are all caught up.</div>';
  };
  // Reuse the list for 2 minutes so every page change does not re-read all users.
  const KEY = 'utilitrack.bell';
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (c && Date.now() - c.at < 2 * 60 * 1000) return draw(c.items);
  } catch { /* ignore */ }
  try {
    const [users, notices] = await Promise.all([getDocs(collection(db, 'users')), getDocs(collection(db, 'notices'))]);
    const week = Date.now() - 7 * 864e5;
    const items = [];
    users.forEach((s) => {
      const u = s.data();
      const t = u.createdAt?.toDate ? u.createdAt.toDate().getTime() : 0;
      if (t >= week && u.role !== 'admin') items.push({ t, html: `${ICONS.users}<div><b>${escapeHtml(u.name || u.email)}</b> signed up as ${escapeHtml(u.role || 'user')}</div>`, href: 'users.html' });
    });
    notices.forEach((s) => {
      const n = s.data();
      if (!n.published) items.push({ t: 0, html: `${ICONS.notices}<div>Draft notice: <b>${escapeHtml(n.title || 'Untitled')}</b></div>`, href: 'notices.html' });
    });
    items.sort((a, b) => b.t - a.t);
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), items })); } catch { /* ignore */ }
    draw(items);
  } catch {
    list.innerHTML = '<div class="note muted">Could not load notifications.</div>';
  }
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}