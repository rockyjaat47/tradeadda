TA.pages = TA.pages || {};

// Checkout: creates a 'pending' purchase request that an admin approves after verifying payment.
// opts: { name, months, perMonth, kind: 'plan'|'ditto'|'static_ip', quantity, extra }
TA.subscribe = function (opts) {
  const { name, months, perMonth, kind = 'plan', quantity = 1, extra = '' } = opts;
  if (!TA.auth.configured || !TA.auth.user()) return TA.ui.toast('Log in to purchase (backend not connected in demo mode)', 'error');
  const base = perMonth * months;
  const pay = TA.PAYMENT || {};
  TA.ui.modal(`<h3>Checkout – ${TA.ui.esc(name)}</h3>
    ${kind === 'plan' ? `<div class="field"><label>Promo code (optional)</label>
      <div class="inline"><input class="input" id="promo" placeholder="e.g. MEGA200" /><button class="btn btn-soft" id="apply" type="button">Apply</button></div></div>` : ''}
    <p class="help">${extra}</p>
    <table><tbody>
      <tr><td>Amount</td><td style="text-align:right" id="amt">${TA.ui.inr(base)}</td></tr>
      <tr><td>GST (18%)</td><td style="text-align:right" id="gst">${TA.ui.inr(base * .18)}</td></tr>
      <tr><td><b>Total payable</b></td><td style="text-align:right"><b id="tot">${TA.ui.inr(base * 1.18)}</b></td></tr>
    </tbody></table>
    <div class="pay-box">
      ${pay.upi ? `<div>Pay via UPI to <b>${TA.ui.esc(pay.upi)}</b> (${TA.ui.esc(pay.payee || '')})</div>
        <a class="btn btn-soft btn-sm" id="upiLink" style="margin-top:8px">Open UPI app</a>` : '<div class="help" style="margin:0">Payment details will be shared by support.</div>'}
      <p class="help">${TA.ui.esc(pay.note || '')}</p>
      <div class="field"><label>UTR / Transaction ID</label><input class="input" id="payRef" placeholder="12-digit UTR" /></div>
    </div>
    <div class="btn-row" style="justify-content:flex-end;margin-top:16px">
      <button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-primary" data-pay>Submit for approval</button></div>`, (b) => {
    let amount = base, promo = null;
    const upd = () => {
      b.querySelector('#amt').textContent = TA.ui.inr(amount);
      b.querySelector('#gst').textContent = TA.ui.inr(amount * .18);
      b.querySelector('#tot').textContent = TA.ui.inr(amount * 1.18);
      const l = b.querySelector('#upiLink');
      if (l) l.href = `upi://pay?pa=${encodeURIComponent(pay.upi)}&pn=${encodeURIComponent(pay.payee || '')}&am=${(amount * 1.18).toFixed(2)}&cu=INR&tn=${encodeURIComponent(name)}`;
    };
    upd();
    b.querySelector('#apply')?.addEventListener('click', () => {
      const code = b.querySelector('#promo').value.trim().toUpperCase();
      const p = (TA.PROMOS || []).find(x => x.code === code && x.active !== false);
      if (p && months === 12) { amount = p.price; promo = p.code; upd(); TA.ui.toast('Promo applied', 'success'); }
      else TA.ui.toast(p ? 'Promo valid only on Annual plan' : 'Invalid promo code', 'error');
    });
    b.querySelector('[data-x]').onclick = TA.ui.closeModal;
    b.querySelector('[data-pay]').onclick = async (e) => {
      const ref = b.querySelector('#payRef').value.trim();
      if (pay.upi && ref.length < 6) return TA.ui.toast('Enter the UTR / transaction ID of your payment', 'error');
      e.target.disabled = true;
      const { error } = await TA.auth.sb.from('subscriptions').insert({
        user_id: TA.auth.user().id, kind, plan_name: name, months, quantity,
        amount: +(amount * 1.18).toFixed(2), promo_code: promo, payment_ref: ref || null, status: 'pending'
      });
      if (error) { e.target.disabled = false; return TA.ui.toast(error.message, 'error'); }
      TA.ui.closeModal();
      TA.ui.toast('Request submitted. It will be activated after payment verification.', 'success');
      TA.router();
    };
  });
};

TA.pendingBanner = async (kind) => {
  const u = TA.auth.user(); if (!u) return;
  const { data } = await TA.auth.sb.from('subscriptions').select('plan_name,created_at').eq('user_id', u.id).eq('kind', kind).eq('status', 'pending');
  const el = document.getElementById('pendingBox');
  if (el && data?.length) el.innerHTML = `<div class="card" style="background:#fef3c7;color:#92400e">⏳ Awaiting approval: ${data.map(d => `<b>${TA.ui.esc(d.plan_name)}</b> (${TA.ui.fmtDate(d.created_at)})`).join(', ')}</div>`;
};

TA.pages.plans = function () {
  const p = TA.auth.profile();
  const active = p?.plan_end && new Date(p.plan_end) > new Date();
  const html = `
  <div class="card plans-head">
    <h3 style="margin-bottom:10px">Brokers Available in TradeAdda</h3>
    <div>${TA.BROKERS.map(b => `<span class="chip-outline">${TA.ui.esc(b)}</span>`).join('')}</div>
    <p class="help">(Brokers marked * charge a separate API fee, payable directly to the broker.)</p>
  </div>
  ${active ? `<div class="card" style="background:var(--primary-softer)">✅ Active plan: <b>${TA.ui.esc(p.plan || '')}</b> – valid till ${TA.ui.fmtDate(p.plan_end)}</div>` : ''}
  <div id="pendingBox"></div>
  ${(TA.PROMOS || []).filter(x => x.active !== false).length ? `<div class="card promo-card">
    <h3>Mega Offer Promo Code 🏆</h3>
    <div class="grid grid-2">
      ${TA.PROMOS.filter(x => x.active !== false).map(p => `<div><div class="help" style="margin:0">${TA.ui.esc(p.text)}</div>
        <div class="promo-code">Code: ${TA.ui.esc(p.code)}</div><div class="progress"><div style="width:${(p.used || 0) * 100}%"></div></div></div>`).join('')}
    </div>
  </div>` : ''}
  <div class="grid grid-3">
    ${TA.PLANS.map(p => `<div class="plan ${p.popular ? 'popular' : ''}">
      ${p.popular ? '<span class="tag tag-green ribbon">POPULAR</span>' : ''}
      <div class="plan-icon">👆</div><h3>${TA.ui.esc(p.name)}</h3>
      <span class="tag tag-green dur">FOR ${p.months} MONTH${p.months > 1 ? 'S' : ''}</span>
      <div class="price"><sup>₹</sup>${p.perMonth}<small> / month</small></div><div>(Excluding GST)</div>
      <ul><li>${p.brokers} Broker(s) Allowed</li>${p.features.map(f => `<li>${TA.ui.esc(f)}</li>`).join('')}</ul>
      <button class="btn btn-primary" style="justify-content:center" data-plan="${p.id}">Subscribe</button>
    </div>`).join('')}
  </div>
  <div style="height:14px"></div>
  ${TA.ui.disclaimer()}`;

  setTimeout(() => {
    TA.pendingBanner('plan');
    document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => {
      const p = TA.PLANS.find(x => x.id === b.dataset.plan);
      TA.subscribe({ name: p.name, months: p.months, perMonth: p.perMonth, kind: 'plan', extra: `${p.months} month(s) × ${TA.ui.inr(p.perMonth)}` });
    });
  });
  return html;
};
