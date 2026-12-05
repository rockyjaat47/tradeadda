// Router, navigation, auth guard and shell behaviour
(function () {
  const NAV = [
    { label: 'Important Notice', icon: '🔔', path: '/important-notice' },
    { label: 'Brokers', icon: '💼', path: '/brokers/list', match: '/brokers' },
    { label: 'TradeAdda Plans', icon: '🚀', path: '/plans' },
    { label: 'Ditto', icon: '⧉', children: [{ label: 'Settings', path: '/ditto/list' }, { label: 'Plans', path: '/ditto/plans' }] },
    { label: 'Static Ip', icon: '🌐', children: [{ label: 'List', path: '/static-ip/list' }, { label: 'Plans', path: '/static-ip/plans' }] },
    { label: 'Favourite setting', icon: '⭐', path: '/favourite-setting' },
    { label: 'Trade Window', icon: '📈', path: '/trade' },
    { label: 'My Profile', icon: '👤', path: '/profile' }
  ];
  const ADMIN_NAV = {
    label: 'Admin Panel', icon: '🛡', admin: true, children: [
      { label: 'Dashboard', path: '/admin' }, { label: 'Users', path: '/admin/users', match: '/admin/user' },
      { label: 'Approvals', path: '/admin/subscriptions' }, { label: 'Site content', path: '/admin/content' },
      { label: 'Announcements', path: '/admin/announcements' }, { label: 'Activity log', path: '/admin/logs' }
    ]
  };

  // access: 'public' (auth pages), 'user' (logged in), 'plan' (needs active plan), 'admin'
  const ROUTES = {
    '/login': ['Login', TA.pages.login, 'public'],
    '/signup': ['Sign up', TA.pages.signup, 'public'],
    '/forgot-password': ['Forgot password', TA.pages.forgot, 'public'],
    '/reset-password': ['Reset password', TA.pages.resetPassword, 'public'],
    '/important-notice': ['Important Notice', TA.pages.notice, 'user'],
    '/brokers/list': ['Broker List', TA.pages.brokerList, 'user'],
    '/brokers/add': ['Add Broker', TA.pages.brokerAdd, 'user'],
    '/plans': ['Plans', TA.pages.plans, 'user'],
    '/ditto/list': ['Ditto Settings', TA.pages.dittoSettings, 'user'],
    '/ditto/plans': ['Ditto Plans', TA.pages.dittoPlans, 'user'],
    '/static-ip/list': ['Static Ip List', TA.pages.staticIpList, 'user'],
    '/static-ip/plans': ['Static Ip Plans', TA.pages.staticIpPlans, 'user'],
    '/favourite-setting': ['Favourite Setting', TA.pages.favourite, 'user'],
    '/trade': ['Trade Window', TA.pages.trade, 'plan'],
    '/profile': ['My Profile', TA.pages.profile, 'user'],
    '/admin': ['Admin Dashboard', TA.pages.adminDashboard, 'admin'],
    '/admin/users': ['Users', TA.pages.adminUsers, 'admin'],
    '/admin/user': ['User', TA.pages.adminUser, 'admin'],
    '/admin/subscriptions': ['Approvals', TA.pages.adminSubs, 'admin'],
    '/admin/content': ['Site content', TA.pages.adminContent, 'admin'],
    '/admin/announcements': ['Announcements', TA.pages.adminAnnouncements, 'admin'],
    '/admin/logs': ['Activity log', TA.pages.adminLogs, 'admin']
  };

  const openGroups = new Set();
  const loggedIn = () => !!TA.auth.user();

  function renderNav(path) {
    const nav = document.getElementById('nav');
    const items = TA.auth.isAdmin() ? [...NAV, ADMIN_NAV] : NAV;
    const childActive = (c) => path === c.path || (c.match && path.startsWith(c.match));
    nav.innerHTML = items.map((n, i) => {
      if (!n.children) {
        const active = path.startsWith(n.match || n.path);
        return `<a href="#${n.path}" class="${active ? 'active' : ''}"><span class="icon">${n.icon}</span><span class="nav-label">${n.label}</span></a>`;
      }
      const active = n.children.some(childActive);
      if (active) openGroups.add(i);
      return `<div class="group ${openGroups.has(i) ? 'open' : ''} ${n.admin ? 'admin-group' : ''}">
        <button class="group-btn ${active ? 'active' : ''}" data-group="${i}"><span class="icon">${n.icon}</span><span class="nav-label">${n.label}</span><span class="chev">›</span></button>
        <div class="sub">${n.children.map(c => `<a href="#${c.path}" class="${childActive(c) ? 'active' : ''}">${c.label}</a>`).join('')}</div></div>`;
    }).join('');
    nav.querySelectorAll('[data-group]').forEach(b => b.onclick = () => {
      const i = +b.dataset.group;
      openGroups.has(i) ? openGroups.delete(i) : openGroups.add(i);
      renderNav(path);
    });
  }

  TA.renderUserChip = function () {
    const p = TA.auth.profile();
    const name = p?.full_name || p?.email || 'Guest';
    document.getElementById('avatarBtn').textContent = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'TA';
    document.getElementById('ddName').textContent = name;
    document.getElementById('ddSub').textContent = p ? (TA.auth.isAdmin() ? 'Administrator' : (TA.auth.hasActivePlan() ? `${p.plan} · till ${new Date(p.plan_end).toLocaleDateString('en-IN')}` : 'No active plan')) : 'Demo mode';
    document.getElementById('ddAdmin').style.display = TA.auth.isAdmin() ? 'block' : 'none';
    document.getElementById('logoutBtn').style.display = loggedIn() ? 'block' : 'none';
  };

  function renderAnnouncements(path) {
    const box = document.getElementById('annBar');
    const dismissed = JSON.parse(sessionStorage.getItem('ta:ann-hidden') || '[]');
    const list = path.startsWith('/admin') ? [] : (TA.auth.state.announcements || []).filter(a => !dismissed.includes(a.id));
    box.innerHTML = list.map(a => `<div class="ann ann-${a.level}"><div><b>${TA.ui.esc(a.title)}</b> ${TA.ui.esc(a.body || '')}</div>
      <button class="ann-x" data-ann="${a.id}" aria-label="Dismiss">✕</button></div>`).join('');
    box.querySelectorAll('[data-ann]').forEach(b => b.onclick = () => {
      sessionStorage.setItem('ta:ann-hidden', JSON.stringify([...dismissed, +b.dataset.ann])); renderAnnouncements(path);
    });
  }

  const planGate = () => `<div class="card" style="text-align:center;padding:40px 20px">
    <div style="font-size:48px">🔒</div><h2>Trade window needs an active plan</h2>
    <p class="help">Subscribe to any TradeAdda plan to unlock one-click trading.</p>
    <a class="btn btn-primary" href="#/plans" style="margin-top:10px">View plans</a></div>`;

  TA.router = function () {
    const raw = location.hash.replace(/^#/, '') || (loggedIn() ? (TA.auth.isAdmin() ? '/admin' : '/favourite-setting') : '/login');
    const [path, qs] = raw.split('?');
    const route = ROUTES[path];
    if (!route) { location.hash = loggedIn() ? '#/favourite-setting' : '#/login'; return; }
    const access = route[2];

    // Without a backend the app runs as an offline demo (no login / admin)
    const demo = !TA.auth.configured;
    if (!demo) {
      if (access !== 'public' && !loggedIn()) { sessionStorage.setItem('ta:after-login', '#' + raw); location.hash = '#/login'; return; }
      if (['/login', '/signup'].includes(path) && loggedIn()) { location.hash = '#/favourite-setting'; return; }
      if (access === 'admin' && !TA.auth.isAdmin()) { TA.ui.toast('Admins only', 'error'); location.hash = '#/favourite-setting'; return; }
    } else if (['/profile'].includes(path) || access === 'admin') { location.hash = '#/login'; return; }

    TA.feed.stop();
    if (TA.tradeKeys) { document.removeEventListener('keydown', TA.tradeKeys); TA.tradeKeys = null; }

    const old = document.getElementById('view');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);

    const authMode = access === 'public';
    document.body.classList.toggle('auth-mode', authMode);
    document.title = `${route[0]} | TradeAdda`;
    if (!authMode) { renderNav(path); TA.renderUserChip(); }
    renderAnnouncements(authMode ? '/admin' : path);
    document.getElementById('demoBar').style.display = demo && !authMode ? 'block' : 'none';

    fresh.innerHTML = access === 'plan' && !demo && !TA.auth.hasActivePlan() ? planGate() : route[1](new URLSearchParams(qs || ''));
    window.scrollTo(0, 0);
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.body.classList.remove('nav-open');
  };

  TA.applyTheme = function (t) {
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  };

  // ---- Shell events ----
  document.getElementById('year').textContent = new Date().getFullYear();

  document.getElementById('themeToggle').onclick = () => {
    const f = TA.store.getFav();
    f.theme = f.theme === 'dark' ? 'light' : 'dark';
    TA.store.saveFav(f);
    TA.applyTheme(f.theme);
    const sel = document.querySelector('#favForm [name=theme]');
    if (sel) sel.value = f.theme;
  };
  const sidebar = document.getElementById('sidebar');
  const isMobile = () => window.matchMedia('(max-width: 900px)').matches;
  const setMobileNav = (open) => {
    sidebar.classList.toggle('mobile-open', open);
    document.body.classList.toggle('nav-open', open);
  };
  document.getElementById('collapseBtn').onclick = () => isMobile() ? setMobileNav(false) : sidebar.classList.toggle('collapsed');
  document.getElementById('menuBtn').onclick = () => setMobileNav(!sidebar.classList.contains('mobile-open'));
  document.getElementById('navOverlay').onclick = () => setMobileNav(false);
  window.addEventListener('resize', () => { if (!isMobile()) setMobileNav(false); });
  document.getElementById('avatarBtn').onclick = (e) => { e.stopPropagation(); document.getElementById('avatarMenu').classList.toggle('open'); };
  document.addEventListener('click', () => document.getElementById('avatarMenu').classList.remove('open'));
  document.getElementById('resetAll').onclick = () => TA.ui.confirm('Clear my app data', 'Brokers, settings, IPs and demo trades will be removed from your account.', () => {
    TA.store.clearAll(); if (TA.auth.user()) TA.auth.pushNow(); TA.applyTheme('light'); TA.router(); TA.ui.toast('App data cleared');
  });
  document.getElementById('logoutBtn').onclick = async () => {
    await TA.auth.signOut();
    sessionStorage.removeItem('ta:after-login');
    TA.applyTheme('light');
    TA.ui.toast('Logged out');
    location.hash = '#/login';
  };
  document.getElementById('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') TA.ui.closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') TA.ui.closeModal(); });

  // ---- Boot ----
  (async () => {
    try { await TA.auth.init(); } catch (err) { console.error(err); TA.ui.toast('Could not reach server: ' + err.message, 'error'); }
    TA.applyTheme(TA.store.getFav().theme);
    document.getElementById('boot').remove();
    window.addEventListener('hashchange', TA.router);
    TA.router();
  })();
})();
