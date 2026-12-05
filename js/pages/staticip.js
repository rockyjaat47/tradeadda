TA.pages = TA.pages || {};

TA.randomIpv6 = () => '2406:da1a:' + Array.from({ length: 6 }, () => Math.floor(Math.random() * 65535).toString(16)).join(':');

TA.pages.staticIpList = function () {
  const ips = TA.store.getIps();
  const brokers = TA.store.getBrokers();
  const html = `
  <div class="card btn-row"><b>My Static IPs</b><span class="spacer"></span><a class="btn btn-primary" href="#/static-ip/plans">Buy Static IP</a></div>
  ${TA.ui.table({
    perPage: 25,
    columns: [
      { label: '#', render: r => ips.indexOf(r) + 1 },
      { label: 'Static IP', key: 'ip' },
      { label: 'Copy', render: r => `<button class="btn btn-soft btn-sm" data-copy="${r.ip}">Copy</button>` },
      { label: 'IP Type', key: 'type' },
      { label: 'Attached Brokers', render: r => brokers.filter(b => b.staticIp === r.ip).map(b => TA.ui.esc(b.broker)).join(', ') || '-' },
      { label: 'Status', render: r => `<span class="tag ${r.end > Date.now() ? 'tag-green' : 'tag-red'}">${r.end > Date.now() ? 'Active' : 'Expired'}</span>` },
      { label: 'End Date', render: r => TA.ui.fmtDate(r.end) },
      { label: 'Action', render: r => `<button class="btn btn-outline btn-sm" data-attach="${r.ip}">Attach to brokers</button>` }
    ],
    rows: ips
  })}`;
  setTimeout(() => document.getElementById('view').addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]'); const a = e.target.closest('[data-attach]');
    if (c) { navigator.clipboard?.writeText(c.dataset.copy); TA.ui.toast('IP copied', 'success'); }
    if (a) {
      const list = TA.store.getBrokers();
      let n = 0;
      list.forEach(b => { if (TA.BROKER_MODEL[b.broker] === 'STATIC IP' && !b.staticIp) { b.staticIp = a.dataset.attach; n++; } });
      TA.store.saveBrokers(list);
      TA.ui.toast(n ? `Attached to ${n} broker(s)` : 'No static-IP brokers without an IP', n ? 'success' : '');
      TA.router();
    }
  }));
  return html;
};

TA.pages.staticIpPlans = function () {
  const html = `
  <div class="card plans-head"><h2>Static IP Plans</h2>
    <p class="help">Required for Zerodha V2, Flattrade V2, Fyers V2 and Alice Blue V2 (Static IP model). One IP works across different brokers.</p></div>
  <div class="grid grid-2">
    ${TA.STATIC_IP_PLANS.map(p => `<div class="plan ${p.popular ? 'popular' : ''}">
      ${p.popular ? '<span class="tag tag-green ribbon">BEST VALUE</span>' : ''}
      <div class="plan-icon">🌐</div><h3>${p.name}</h3>
      <span class="tag tag-green dur">FOR ${p.months} MONTH${p.months > 1 ? 'S' : ''}</span>
      <div class="price"><sup>₹</sup>${p.price}<small> / month</small></div><div>(Excluding GST)</div>
      <ul>${p.features.map(f => `<li>${f}</li>`).join('')}</ul>
      <button class="btn btn-primary" style="justify-content:center" data-ip="${p.id}">Buy Now</button></div>`).join('')}
  </div>
  <div style="height:14px"></div>${TA.ui.disclaimer()}`;
  setTimeout(() => document.querySelectorAll('[data-ip]').forEach(b => b.onclick = () => {
    const p = TA.STATIC_IP_PLANS.find(x => x.id === b.dataset.ip);
    TA.ui.confirm(`Buy ${p.name}`, `Total ${TA.ui.inr(p.price * p.months * 1.18)} incl. GST (demo – no real payment).`, () => {
      const ips = TA.store.getIps();
      ips.push({ ip: TA.randomIpv6(), type: 'IPv6', status: 'Active', end: Date.now() + p.months * 30 * 864e5 });
      TA.store.saveIps(ips);
      TA.ui.toast('Static IP allotted', 'success');
      location.hash = '#/static-ip/list';
    });
  }));
  return html;
};
