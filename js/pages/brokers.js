TA.pages = TA.pages || {};

TA.pages.brokerList = function () {
  const brokers = TA.store.getBrokers();
  const html = `
  <div class="grid grid-2 broker-actions" style="margin-bottom:14px">
    <div class="card btn-row" style="margin:0">
      <a class="btn btn-primary" style="background:#6d28d9" href="#/brokers/add?broker=UPSTOX-V2">Add Upstox</a>
      <a class="btn btn-primary" href="#/brokers/add?broker=DHAN">Add Dhan</a>
      <span class="help" style="margin:0">⚡ TradeAdda · No subscription needed</span>
    </div>
    <div class="card btn-row" style="margin:0">
      <a class="btn btn-primary" href="#/brokers/add">Add Other Broker</a>
      <button class="btn btn-outline" id="refreshBrokers">Refresh</button>
      <span class="spacer"></span>
      <a class="btn btn-primary" href="#/trade">Open TradeAdda Window</a>
    </div>
  </div>
  ${TA.ui.table({
    columns: [
      { label: 'Broker', key: 'broker' },
      { label: 'Broker ID', key: 'loginId' },
      { label: 'Name Tag', key: 'nameTag' },
      { label: 'App ID', render: r => TA.ui.esc(r.apiKey.slice(0, 6) + '••••') },
      { label: 'Static IP', render: r => r.staticIp ? TA.ui.esc(r.staticIp) : (TA.BROKER_MODEL[r.broker] === 'STATIC IP' ? '<span class="tag tag-red">Required</span>' : '<span class="tag tag-grey">Not needed</span>') },
      { label: 'Status', render: r => r.tokenAt && Date.now() - r.tokenAt < 864e5 ? '<span class="tag tag-green">Active</span>' : '<span class="tag tag-red">Token expired</span>' },
      { label: 'Last Token Generated At', render: r => TA.ui.fmtDate(r.tokenAt) },
      { label: 'Generate Token', render: r => `<button class="btn btn-soft btn-sm" data-token="${r.id}">Generate</button>` },
      { label: 'Action', render: r => `<button class="btn btn-ghost btn-sm" data-del="${r.id}">Delete</button>` },
      { label: 'Added At', render: r => TA.ui.fmtDate(r.addedAt) }
    ],
    rows: brokers
  })}
  <div class="card hero">
    <div><h2>TradeAdda Ditto 🎉</h2><p>Trade. Replicate. Succeed.<br/>Trading is never gonna be the same again.</p>
      <a class="btn btn-primary" href="#/ditto/plans" style="margin-top:12px">Show Ditto Plans</a></div>
    <div class="hero-art">🧑‍💻</div>
  </div>`;

  setTimeout(() => {
    const view = document.getElementById('view');
    document.getElementById('refreshBrokers').onclick = () => { TA.router(); TA.ui.toast('Broker list refreshed'); };
    view.addEventListener('click', (e) => {
      const t = e.target.closest('[data-token]');
      const d = e.target.closest('[data-del]');
      if (t) {
        const list = TA.store.getBrokers();
        const b = list.find(x => x.id === t.dataset.token);
        b.tokenAt = Date.now();
        TA.store.saveBrokers(list);
        TA.ui.toast(`Token generated for ${b.nameTag || b.broker}`, 'success');
        TA.router();
      }
      if (d) {
        TA.ui.confirm('Delete broker', 'This broker account will be removed from TradeAdda.', () => {
          TA.store.saveBrokers(TA.store.getBrokers().filter(x => x.id !== d.dataset.del));
          TA.ui.toast('Broker deleted');
          TA.router();
        });
      }
    });
  });
  return html;
};

TA.pages.brokerAdd = function (params) {
  const pre = params.get('broker') || '';
  const redirect = location.origin + location.pathname.replace(/index\.html$/, '') + 'callback';
  const html = `
  <div class="grid grid-split">
    <div class="card">
      <div class="card-title">Steps to generate API Key and API Secret key</div>
      <ol class="help" style="font-size:13.5px;line-height:2">
        <li>Log in to your broker's developer / API portal.</li>
        <li>Create a new app and paste the <b>Redirect URL</b> shown on the right.</li>
        <li>Copy the generated <b>API Key</b> and <b>Secret Key</b>.</li>
        <li>Fill in the form and click <b>Add Broker</b>.</li>
        <li>Go to Brokers and click <b>Generate Token</b> every trading day.</li>
      </ol>
      <div style="aspect-ratio:16/9;border-radius:10px;background:linear-gradient(135deg,var(--primary),#0d9488);display:grid;place-items:center;color:#fff;font-size:22px;font-weight:800">▶ How to add broker in TradeAdda</div>
    </div>
    <div class="card">
      <div class="card-title">Add broker API details</div>
      <p class="help" style="color:var(--danger);text-align:center;margin-top:-6px">Please DO NOT enter your account password in below form.</p>
      <form id="brokerForm" class="grid">
        <select class="input" name="broker" required>
          <option value="">Select broker</option>
          ${TA.BROKERS.map(b => `<option ${b === pre ? "selected" : ""}>${TA.ui.esc(b)}</option>`).join("")}
        </select>
        <input class="input" name="loginId" placeholder="Broker Login Id" required />
        <input class="input" name="apiKey" placeholder="Api Key" required />
        <input class="input" name="secret" placeholder="App secret Key" type="password" required />
        <input class="input" name="nameTag" placeholder="Name tag for account (Ex. XYZ's account)" />
        <div class="field"><label>Redirect URL</label>
          <div class="inline"><input class="input" id="redir" readonly value="${pre ? redirect : ''}" placeholder="Please select broker" />
          <button type="button" class="btn btn-soft" id="copyRedir">Copy</button></div></div>
        <div class="btn-row"><button class="btn btn-primary" style="flex:1">Add Broker</button>
          <a class="btn btn-grey" style="flex:1;justify-content:center" href="#/brokers/list">Cancel</a></div>
      </form>
    </div>
  </div>`;

  setTimeout(() => {
    const f = document.getElementById('brokerForm');
    const redir = document.getElementById('redir');
    f.broker.onchange = () => { redir.value = f.broker.value ? redirect : ''; };
    document.getElementById('copyRedir').onclick = () => {
      if (!redir.value) return TA.ui.toast('Select a broker first', 'error');
      navigator.clipboard?.writeText(redir.value);
      TA.ui.toast('Redirect URL copied', 'success');
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const list = TA.store.getBrokers();
      if (list.some(b => b.broker === d.broker && b.loginId === d.loginId)) return TA.ui.toast('This broker account already exists', 'error');
      const ip = TA.store.getIps().find(i => i.status === 'Active');
      list.push({ id: TA.store.uid(), broker: d.broker, loginId: d.loginId, apiKey: d.apiKey, nameTag: d.nameTag,
        staticIp: TA.BROKER_MODEL[d.broker] === 'STATIC IP' && ip ? ip.ip : '', tokenAt: null, addedAt: Date.now() });
      TA.store.saveBrokers(list);
      TA.ui.toast('Broker added successfully', 'success');
      location.hash = '#/brokers/list';
    };
  });
  return html;
};
