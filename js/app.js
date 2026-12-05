// Router, navigation and shell behaviour
(function () {
  const NAV = [
    { label: 'Important Notice', icon: '🔔', path: '/important-notice' },
    { label: 'Brokers', icon: '💼', path: '/brokers/list', match: '/brokers' },
    { label: 'TradeAdda Plans', icon: '🚀', path: '/plans' },
    { label: 'Ditto', icon: '⧉', children: [{ label: 'Settings', path: '/ditto/list' }, { label: 'Plans', path: '/ditto/plans' }] },
    { label: 'Static Ip', icon: '🌐', children: [{ label: 'List', path: '/static-ip/list' }, { label: 'Plans', path: '/static-ip/plans' }] },
    { label: 'Favourite setting', icon: '⭐', path: '/favourite-setting' },
    { label: 'Trade Window', icon: '📈', path: '/trade' }
  ];

  const ROUTES = {
    '/important-notice': ['Important Notice', TA.pages.notice],
    '/brokers/list': ['Broker List', TA.pages.brokerList],
    '/brokers/add': ['Add Broker', TA.pages.brokerAdd],
    '/plans': ['Plans', TA.pages.plans],
    '/ditto/list': ['Ditto Settings', TA.pages.dittoSettings],
    '/ditto/plans': ['Ditto Plans', TA.pages.dittoPlans],
    '/static-ip/list': ['Static Ip List', TA.pages.staticIpList],
    '/static-ip/plans': ['Static Ip Plans', TA.pages.staticIpPlans],
    '/favourite-setting': ['Favourite Setting', TA.pages.favourite],
    '/trade': ['Trade Window', TA.pages.trade]
  };

  const openGroups = new Set();

  function renderNav(path) {
    const nav = document.getElementById('nav');
    nav.innerHTML = NAV.map((n, i) => {
      if (!n.children) {
        const active = path.startsWith(n.match || n.path);
        return `<a href="#${n.path}" class="${active ? 'active' : ''}"><span class="icon">${n.icon}</span><span class="nav-label">${n.label}</span></a>`;
      }
      const active = n.children.some(c => path === c.path);
      if (active) openGroups.add(i);
      return `<div class="group ${openGroups.has(i) ? 'open' : ''}">
        <button class="group-btn ${active ? 'active' : ''}" data-group="${i}"><span class="icon">${n.icon}</span><span class="nav-label">${n.label}</span><span class="chev">›</span></button>
        <div class="sub">${n.children.map(c => `<a href="#${c.path}" class="${path === c.path ? 'active' : ''}">${c.label}</a>`).join('')}</div></div>`;
    }).join('');
    nav.querySelectorAll('[data-group]').forEach(b => b.onclick = () => {
      const i = +b.dataset.group;
      openGroups.has(i) ? openGroups.delete(i) : openGroups.add(i);
      renderNav(path);
    });
  }

  TA.router = function () {
    const raw = location.hash.replace(/^#/, '') || '/favourite-setting';
    const [path, qs] = raw.split('?');
    const route = ROUTES[path];
    if (!route) { location.hash = '#/favourite-setting'; return; }

    // Clean up trade window listeners when leaving it
    TA.feed.stop();
    if (TA.tradeKeys) { document.removeEventListener('keydown', TA.tradeKeys); TA.tradeKeys = null; }

    // Replace the view node so per-page delegated listeners don't pile up
    const old = document.getElementById('view');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);

    document.title = `${route[0]} | TradeAdda`;
    renderNav(path);
    fresh.innerHTML = route[1](new URLSearchParams(qs || ''));
    window.scrollTo(0, 0);
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.body.classList.remove('nav-open');
  };

  TA.applyTheme = function (t) {
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  };

  // Shell events
  document.getElementById('year').textContent = new Date().getFullYear();
  TA.applyTheme(TA.store.getFav().theme);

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
  document.getElementById('resetAll').onclick = () => TA.ui.confirm('Clear all local data', 'Brokers, settings, IPs and demo trades stored in this browser will be removed.', () => {
    TA.store.clearAll(); TA.applyTheme('light'); TA.router(); TA.ui.toast('Local data cleared');
  });
  document.getElementById('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') TA.ui.closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') TA.ui.closeModal(); });

  window.addEventListener('hashchange', TA.router);
  TA.router();
})();
