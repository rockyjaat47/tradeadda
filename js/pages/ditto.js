TA.pages = TA.pages || {};

// Ditto = copy trading: orders on parent account are replicated to child accounts × multiplier
TA.pages.dittoSettings = function () {
  const d = Object.assign(TA.store.getDitto(), TA.dittoLimits());
  const brokers = TA.store.getBrokers();
  const parent = brokers.find(b => b.id === d.parent);
  const label = (b) => `${b.broker} – ${b.nameTag || b.loginId}`;

  const html = `
  <div class="card btn-row">
    <div><b>Parent Broker:</b><br/><span class="help" style="margin:0">${parent ? TA.ui.esc(label(parent)) : 'No Parent'}</span></div>
    <div class="field" style="width:110px"><label>Max Allowed Child</label><input class="input" disabled value="${d.maxChild}"/></div>
    <div class="field" style="width:110px"><label>Max multiplier</label><input class="input" disabled value="${d.maxMultiplier}"/></div>
    <button class="btn btn-soft" id="chgParent">Change Parent</button>
    <button class="btn btn-soft" id="attachChild">Attach Child</button>
    <span class="spacer"></span>
    <a class="btn btn-soft" href="#/ditto/plans">Buy Extra Child</a>
    <button class="btn btn-outline" id="dittoRefresh">Refresh</button>
  </div>
  ${TA.ui.table({
    columns: [
      { label: 'Broker', render: c => TA.ui.esc(brokers.find(b => b.id === c.brokerId)?.broker || 'Removed') },
      { label: 'Child ID', render: c => TA.ui.esc(brokers.find(b => b.id === c.brokerId)?.loginId || '-') },
      { label: 'Multiplier', render: c => `${c.multiplier}x` },
      { label: 'Status', render: c => `<button class="tag ${c.active ? 'tag-green' : 'tag-grey'}" style="border:0" data-toggle="${c.brokerId}">${c.active ? 'Active' : 'Paused'}</button>` },
      { label: 'Action', render: c => `<button class="btn btn-ghost btn-sm" data-detach="${c.brokerId}">Detach</button>` },
      { label: 'Added At', render: c => TA.ui.fmtDate(c.addedAt) }
    ],
    rows: d.children
  })}`;

  setTimeout(() => {
    const needBrokers = () => { if (!brokers.length) { TA.ui.toast('Add a broker first', 'error'); location.hash = '#/brokers/add'; return true; } };
    document.getElementById('dittoRefresh').onclick = () => TA.router();
    document.getElementById('chgParent').onclick = () => {
      if (needBrokers()) return;
      TA.ui.modal(`<h3>Change Parent</h3><div class="field"><label>Parent broker</label>
        <select class="input" id="p">${brokers.map(b => `<option value="${b.id}" ${b.id === d.parent ? 'selected' : ''}>${TA.ui.esc(label(b))}</option>`).join('')}</select></div>
        <div class="btn-row" style="justify-content:flex-end"><button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-primary" data-s>Save</button></div>`, (m) => {
        m.querySelector('[data-x]').onclick = TA.ui.closeModal;
        m.querySelector('[data-s]').onclick = () => {
          d.parent = m.querySelector('#p').value;
          d.children = d.children.filter(c => c.brokerId !== d.parent);
          TA.store.saveDitto(d); TA.ui.closeModal(); TA.ui.toast('Parent updated', 'success'); TA.router();
        };
      });
    };
    document.getElementById('attachChild').onclick = () => {
      if (needBrokers()) return;
      if (!d.parent) return TA.ui.toast('Set a parent broker first', 'error');
      if (d.children.length >= d.maxChild) { TA.ui.toast(d.maxChild ? 'Max child limit reached – buy extra child' : 'Buy a Ditto plan to attach child accounts', 'error'); return; }
      const avail = brokers.filter(b => b.id !== d.parent && !d.children.some(c => c.brokerId === b.id));
      if (!avail.length) return TA.ui.toast('No other broker accounts available to attach', 'error');
      TA.ui.modal(`<h3>Attach Child</h3>
        <div class="field"><label>Child broker</label><select class="input" id="c">${avail.map(b => `<option value="${b.id}">${TA.ui.esc(label(b))}</option>`).join('')}</select></div>
        <div class="field"><label>Multiplier (1 – ${d.maxMultiplier})</label><input class="input" id="mul" type="number" min="1" max="${d.maxMultiplier}" value="1"/></div>
        <div class="btn-row" style="justify-content:flex-end"><button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-primary" data-s>Attach</button></div>`, (m) => {
        m.querySelector('[data-x]').onclick = TA.ui.closeModal;
        m.querySelector('[data-s]').onclick = () => {
          const mul = Math.min(d.maxMultiplier, Math.max(1, +m.querySelector('#mul').value || 1));
          d.children.push({ brokerId: m.querySelector('#c').value, multiplier: mul, active: true, addedAt: Date.now() });
          TA.store.saveDitto(d); TA.ui.closeModal(); TA.ui.toast('Child attached', 'success'); TA.router();
        };
      });
    };
    document.getElementById('view').addEventListener('click', (e) => {
      const t = e.target.closest('[data-toggle]'); const x = e.target.closest('[data-detach]');
      if (t) { const c = d.children.find(c => c.brokerId === t.dataset.toggle); c.active = !c.active; TA.store.saveDitto(d); TA.router(); }
      if (x) { d.children = d.children.filter(c => c.brokerId !== x.dataset.detach); TA.store.saveDitto(d); TA.ui.toast('Child detached'); TA.router(); }
    });
  });
  return html;
};

TA.pages.dittoPlans = function () {
  const D = TA.DITTO_PLAN; const price = D.price;
  const html = `
  <div class="card">
    <div id="pendingBox"></div><div class="plans-head"><h2>Ditto Plans</h2><p class="help">Brokers Available</p>
      <div>${TA.DITTO_BROKERS.map(b => `<span class="chip-outline" style="text-transform:none">${TA.ui.esc(b)}</span>`).join('')}</div></div>
    <div class="plan popular" style="margin-top:16px">
      <span class="tag tag-green ribbon">POPULAR</span>
      <div class="plan-icon">🚀</div><h3>${TA.ui.esc(D.name)}</h3>
      <span class="tag tag-green dur">FOR ${D.months} MONTH${D.months > 1 ? 'S' : ''}</span>
      <div class="price"><sup>₹</sup>${price}<small> / month</small></div><div>(Excluding GST)</div>
      <ul>${D.features.map(f => `<li>${TA.ui.esc(f)}</li>`).join('')}</ul>
      <div>How many child broker accounts do you want to use?</div>
      <div class="counter"><button id="minus">−</button><b id="cnt">2</b><button id="plus">+</button></div>
      <div class="help" style="margin-top:0">Total: <b id="dtot">${TA.ui.inr(price * 2)}</b> / month</div>
      <div><button class="btn btn-primary" id="dsub">Subscribe</button></div>
    </div>
  </div>
  ${TA.ui.disclaimer()}`;
  setTimeout(() => {
    TA.pendingBanner('ditto');
    let n = 2;
    const upd = () => { document.getElementById('cnt').textContent = n; document.getElementById('dtot').textContent = TA.ui.inr(price * n); };
    document.getElementById('minus').onclick = () => { n = Math.max(1, n - 1); upd(); };
    document.getElementById('plus').onclick = () => { n = Math.min(20, n + 1); upd(); };
    document.getElementById('dsub').onclick = () => {
      TA.subscribe({ name: `${D.name} (${n} child)`, months: D.months, perMonth: price * n, kind: 'ditto', quantity: n, extra: `${n} child account(s) × ${TA.ui.inr(price)}` });
    };
  });
  return html;
};
