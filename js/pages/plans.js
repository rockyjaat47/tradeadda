TA.pages = TA.pages || {};

TA.subscribe = function (name, months, perMonth, extra = '') {
  const base = perMonth * months;
  TA.ui.modal(`<h3>Subscribe – ${TA.ui.esc(name)}</h3>
    <div class="field"><label>Promo code (optional)</label>
      <div class="inline"><input class="input" id="promo" placeholder="e.g. MEGA200" /><button class="btn btn-soft" id="apply">Apply</button></div></div>
    <p class="help">${extra}</p>
    <table><tbody>
      <tr><td>Plan amount</td><td style="text-align:right" id="amt">${TA.ui.inr(base)}</td></tr>
      <tr><td>GST (18%)</td><td style="text-align:right" id="gst">${TA.ui.inr(base * .18)}</td></tr>
      <tr><td><b>Total</b></td><td style="text-align:right"><b id="tot">${TA.ui.inr(base * 1.18)}</b></td></tr>
    </tbody></table>
    <div class="btn-row" style="justify-content:flex-end;margin-top:16px">
      <button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-primary" data-pay>Proceed to pay</button></div>`, (b) => {
    let amount = base;
    const upd = () => {
      b.querySelector('#amt').textContent = TA.ui.inr(amount);
      b.querySelector('#gst').textContent = TA.ui.inr(amount * .18);
      b.querySelector('#tot').textContent = TA.ui.inr(amount * 1.18);
    };
    b.querySelector('#apply').onclick = () => {
      const code = b.querySelector('#promo').value.trim().toUpperCase();
      const p = TA.PROMOS.find(x => x.code === code);
      if (p && months === 12) { amount = p.price; upd(); TA.ui.toast('Promo applied', 'success'); }
      else TA.ui.toast(p ? 'Promo valid only on Annual plan' : 'Invalid promo code', 'error');
    };
    b.querySelector('[data-x]').onclick = TA.ui.closeModal;
    b.querySelector('[data-pay]').onclick = () => {
      const subs = TA.store.getSubs();
      subs.push({ name, months, amount, at: Date.now(), end: Date.now() + months * 30 * 864e5 });
      TA.store.saveSubs(subs);
      TA.ui.closeModal();
      TA.ui.toast(`${name} activated (demo – connect a payment gateway here)`, 'success');
    };
  });
};

TA.pages.plans = function () {
  const sub = TA.store.getSubs().filter(s => s.end > Date.now()).pop();
  const html = `
  <div class="card plans-head">
    <h3 style="margin-bottom:10px">Brokers Available in TradeAdda</h3>
    <div>${TA.BROKERS.map(b => `<span class="chip-outline">${b}</span>`).join('')}</div>
    <p class="help">(Brokers marked * charge a separate API fee, payable directly to the broker.)</p>
  </div>
  ${sub ? `<div class="card" style="background:var(--primary-softer)">✅ Active plan: <b>${TA.ui.esc(sub.name)}</b> – valid till ${TA.ui.fmtDate(sub.end)}</div>` : ''}
  <div class="card promo-card">
    <h3>Mega Offer Promo Code 🏆</h3>
    <div class="grid grid-2">
      ${TA.PROMOS.map(p => `<div><div class="help" style="margin:0">${p.text}</div>
        <div class="promo-code">Code: ${p.code}</div><div class="progress"><div style="width:${p.used * 100}%"></div></div></div>`).join('')}
    </div>
  </div>
  <div class="grid grid-3">
    ${TA.PLANS.map(p => `<div class="plan ${p.popular ? 'popular' : ''}">
      ${p.popular ? '<span class="tag tag-green ribbon">POPULAR</span>' : ''}
      <div class="plan-icon">👆</div><h3>${p.name}</h3>
      <span class="tag tag-green dur">FOR ${p.months} MONTH${p.months > 1 ? 'S' : ''}</span>
      <div class="price"><sup>₹</sup>${p.perMonth}<small> / month</small></div><div>(Excluding GST)</div>
      <ul><li>${p.brokers} Broker(s) Allowed</li>${p.features.map(f => `<li>${f}</li>`).join('')}</ul>
      <button class="btn btn-primary" style="justify-content:center" data-plan="${p.id}">Subscribe</button>
    </div>`).join('')}
  </div>
  <div style="height:14px"></div>
  ${TA.ui.disclaimer()}`;

  setTimeout(() => document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => {
    const p = TA.PLANS.find(x => x.id === b.dataset.plan);
    TA.subscribe(p.name, p.months, p.perMonth, `${p.months} month(s) × ${TA.ui.inr(p.perMonth)}`);
  }));
  return html;
};
