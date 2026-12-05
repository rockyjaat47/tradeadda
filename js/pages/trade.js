TA.pages = TA.pages || {};

// Demo one-click trading window (paper trading on simulated prices).
// Replace TA.feed with a real broker websocket + order API later.
TA.feed = {
  spot: {}, prices: {}, timer: null, listeners: new Set(),
  init(sym) {
    if (!this.spot[sym]) this.spot[sym] = TA.SYMBOLS[sym].spot;
  },
  optPrice(sym, strike, type) {
    const key = `${sym}${strike}${type}`;
    const s = this.spot[sym];
    const intrinsic = Math.max(0, type === 'CE' ? s - strike : strike - s);
    const tv = Math.max(2, TA.SYMBOLS[sym].step * 2.2 * Math.exp(-Math.abs(s - strike) / (TA.SYMBOLS[sym].step * 4)));
    const base = intrinsic + tv;
    const prev = this.prices[key] ?? base;
    const p = Math.max(0.05, +(prev + (base - prev) * 0.5 + (Math.random() - 0.5) * 0.6).toFixed(2));
    this.prices[key] = p;
    return p;
  },
  ltp(key) { return this.prices[key]; },
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      Object.keys(this.spot).forEach(sym => { this.spot[sym] = +(this.spot[sym] * (1 + (Math.random() - 0.5) * 0.0008)).toFixed(2); });
      this.listeners.forEach(fn => fn());
    }, 1000);
  },
  stop() { clearInterval(this.timer); this.timer = null; this.listeners.clear(); }
};

TA.pages.trade = function () {
  const fav = TA.store.getFav();
  const brokers = TA.store.getBrokers();
  let state = TA.store.getTrade();
  let sym = fav.symbol !== 'None' ? fav.symbol : 'BANKNIFTY';
  let lots = 1;
  let mtmSL = '', mtmTGT = '';
  const strikeOffset = (s) => { if (!s || s === 'None') return null; if (s === 'ATM') return 0; const m = s.match(/ATM ([+-]) (\d)/); return m ? (m[1] === '+' ? 1 : -1) * +m[2] : 0; };

  TA.feed.init(sym);

  const html = `
  <div class="card trade-top">
    <div class="field"><label>Broker</label><select class="input" id="tBroker">
      ${brokers.length ? brokers.map(b => `<option value="${b.id}">${TA.ui.esc(b.broker)} – ${TA.ui.esc(b.nameTag || b.loginId)}</option>`).join('') : '<option value="paper">Paper Trading (demo)</option>'}</select></div>
    <div class="field"><label>Symbol</label>${TA.ui.select('sym', Object.keys(TA.SYMBOLS), sym, 'id="tSym"')}</div>
    <div class="field" style="min-width:90px"><label>Lots</label><input class="input" id="tLots" type="number" min="1" value="1"/></div>
    <div class="field"><label>Product</label><input class="input" disabled value="${fav.productType}"/></div>
    <div class="field"><label>Order Type</label><input class="input" disabled value="${fav.orderType}${fav.orderType === 'Market Protection' ? ' ' + fav.marketProtection : ''}"/></div>
    <div><div class="help" style="margin:0">Spot</div><div class="spot" id="tSpot">-</div></div>
    <span class="spacer"></span>
    <div class="btn-row">
      <button class="btn btn-primary" id="quickCE">Buy CE <span class="kbd">↑</span></button>
      <button class="btn btn-danger" id="quickPE">Buy PE <span class="kbd">↓</span></button>
    </div>
  </div>

  <div class="grid grid-trade">
    <div class="table-wrap"><table class="chain"><thead><tr>
      <th class="col-ba">CE Bid/Ask</th><th>CE LTP</th><th></th><th>Strike</th><th></th><th>PE LTP</th><th class="col-ba">PE Bid/Ask</th></tr></thead>
      <tbody id="chainBody"></tbody></table></div>

    <div>
      <div class="card">
        <div class="btn-row"><div><div class="help" style="margin:0">Live MTM</div><div class="mtm-box" id="mtm">₹0</div></div>
          <span class="spacer"></span>
          <button class="btn btn-danger btn-sm" id="closeAll" ${fav.closeAllF6 === 'Disabled' ? 'disabled' : ''}>Close All <span class="kbd">F6</span></button>
          <button class="btn btn-outline btn-sm" id="cancelAll" ${fav.cancelAllF7 === 'Disabled' ? 'disabled' : ''}>Cancel All <span class="kbd">F7</span></button></div>
        <div class="grid grid-2" style="margin-top:12px">
          <div class="field"><label>MTM Stoploss (₹)</label><input class="input" id="mtmSL" type="number" placeholder="e.g. 2000"/></div>
          <div class="field"><label>MTM Target (₹)</label><input class="input" id="mtmTGT" type="number" placeholder="e.g. 5000"/></div>
        </div>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Instrument</th><th>Qty</th><th>Avg</th><th>LTP</th><th>SL / TGT</th><th>P&amp;L</th><th></th></tr></thead>
        <tbody id="posBody"></tbody></table></div>
      <div class="table-wrap"><table><thead><tr><th>Time</th><th>Order</th><th>Qty</th><th>Price</th><th>Status</th></tr></thead>
        <tbody id="ordBody"></tbody></table></div>
    </div>
  </div>
  <p class="help">Demo mode: prices are simulated and orders are paper trades.<span class="shortcut-help"> Shortcuts: <span class="kbd">↑</span> buy CE, <span class="kbd">↓</span> buy PE, <span class="kbd">F6</span> close all, <span class="kbd">F7</span> cancel all.</span></p>`;

  setTimeout(() => {
    const save = () => TA.store.saveTrade(state);
    const step = () => TA.SYMBOLS[sym].step;
    const atm = () => Math.round(TA.feed.spot[sym] / step()) * step();
    const showBidAsk = fav.bidAsk.startsWith('Yes');
    const showGraph = !fav.showLtpGraph.startsWith('No');
    const lo = {}, hi = {};

    const slFor = (s, ltp) => {
      const a = fav.assetWise.find(x => x.asset === s);
      const sl = a?.sl ? { v: +a.sl, u: a.slUnit } : fav.slEnabled ? { v: +fav.slValue, u: fav.slUnit } : null;
      const tg = a?.tgt ? { v: +a.tgt, u: a.tgtUnit } : fav.tgtEnabled ? { v: +fav.tgtValue, u: fav.tgtUnit } : null;
      const calc = (o, dir) => o ? +(ltp + dir * (o.u === 'Points' ? o.v : ltp * o.v / 100)).toFixed(2) : null;
      return { sl: calc(sl, -1), tgt: calc(tg, 1), trail: fav.slType.startsWith('Trail') && sl ? sl : null };
    };

    const place = (strike, type, side) => {
      const key = `${sym}${strike}${type}`;
      const ltp = TA.feed.ltp(key) ?? TA.feed.optPrice(sym, strike, type);
      const qty = lots * TA.SYMBOLS[sym].lot * (side === 'BUY' ? 1 : -1);
      const name = `${sym} ${strike} ${type}`;
      state.orders.unshift({ t: Date.now(), name, side, qty: Math.abs(qty), price: ltp, status: 'COMPLETE' });
      let p = state.positions.find(x => x.key === key);
      if (!p) { p = { key, name, sym, strike, type, qty: 0, avg: 0 }; state.positions.push(p); }
      const newQty = p.qty + qty;
      if (newQty === 0) { p.realised = (p.realised || 0) + (ltp - p.avg) * p.qty; p.qty = 0; }
      else if (Math.sign(newQty) === Math.sign(p.qty) || p.qty === 0) { p.avg = +((p.avg * p.qty + ltp * qty) / newQty).toFixed(2); p.qty = newQty; }
      else { p.realised = (p.realised || 0) + (ltp - p.avg) * -qty; p.qty = newQty; }
      if (p.qty !== 0) Object.assign(p, slFor(sym, p.avg));
      save();
      TA.ui.toast(`${side} ${Math.abs(qty)} ${name} @ ${ltp}`, side === 'BUY' ? 'success' : 'error');
      renderSide();
    };

    const closePos = (p, reason) => {
      if (!p.qty) return;
      const ltp = TA.feed.ltp(p.key) ?? p.avg;
      state.orders.unshift({ t: Date.now(), name: p.name + (reason ? ` (${reason})` : ''), side: p.qty > 0 ? 'SELL' : 'BUY', qty: Math.abs(p.qty), price: ltp, status: 'COMPLETE' });
      p.realised = (p.realised || 0) + (ltp - p.avg) * p.qty;
      p.qty = 0;
    };

    const renderChain = () => {
      document.getElementById('tSpot').innerHTML = `${TA.feed.spot[sym].toLocaleString('en-IN')} `;
      const a = atm(), s = step();
      const ceSel = strikeOffset(fav.callStrike), peSel = strikeOffset(fav.putStrike);
      let rows = '';
      for (let i = -6; i <= 6; i++) {
        const k = a + i * s;
        const ce = TA.feed.optPrice(sym, k, 'CE'), pe = TA.feed.optPrice(sym, k, 'PE');
        [['CE', ce], ['PE', pe]].forEach(([t, v]) => { const key = sym + k + t; lo[key] = Math.min(lo[key] ?? v, v); hi[key] = Math.max(hi[key] ?? v, v); });
        const bar = (t, v) => { const key = sym + k + t, r = hi[key] - lo[key] || 1; return showGraph ? `<span class="rangebar" title="L ${lo[key]} / H ${hi[key]}"><i style="left:${((v - lo[key]) / r) * 100}%"></i></span>` : ''; };
        const ba = (v) => showBidAsk ? `${(v - 0.05).toFixed(2)} / ${(v + 0.05).toFixed(2)}` : '';
        const fav1 = (i === ceSel ? ' ★' : ''), fav2 = (i === peSel ? ' ★' : '');
        rows += `<tr class="${i === 0 ? 'atm' : ''}">
          <td class="col-ba">${ba(ce)}</td><td class="${i < 0 ? 'itm' : ''}">${ce.toFixed(2)}${fav1}<br/>${bar('CE', ce)}</td>
          <td><span class="bs"><button class="b" data-o="${k}|CE|BUY">B</button><button class="s" data-o="${k}|CE|SELL">S</button></span></td>
          <td class="strike">${k}</td>
          <td><span class="bs"><button class="b" data-o="${k}|PE|BUY">B</button><button class="s" data-o="${k}|PE|SELL">S</button></span></td>
          <td class="${i > 0 ? 'itm' : ''}">${pe.toFixed(2)}${fav2}<br/>${bar('PE', pe)}</td><td class="col-ba">${ba(pe)}</td></tr>`;
      }
      document.getElementById('chainBody').innerHTML = rows;
    };

    const renderSide = () => {
      let mtm = 0;
      state.positions.forEach(p => {
        const ltp = p.qty ? (TA.feed.ltp(p.key) ?? p.avg) : 0;
        if (p.qty) {
          // Trailing SL: move SL up as price rises
          if (p.trail && p.qty > 0) {
            const gap = p.trail.u === 'Points' ? p.trail.v : ltp * p.trail.v / 100;
            p.sl = Math.max(p.sl ?? 0, +(ltp - gap).toFixed(2));
          }
          if (p.qty > 0 && p.sl && ltp <= p.sl) closePos(p, 'SL hit');
          else if (p.qty > 0 && p.tgt && ltp >= p.tgt) closePos(p, 'Target hit');
        }
        p.pnl = (p.realised || 0) + (p.qty ? (ltp - p.avg) * p.qty : 0);
        mtm += p.pnl;
      });
      if (mtmSL && mtm <= -Math.abs(mtmSL) && state.positions.some(p => p.qty)) { state.positions.forEach(p => closePos(p, 'MTM SL')); TA.ui.toast('MTM stoploss hit – all positions closed', 'error'); }
      if (mtmTGT && mtm >= +mtmTGT && state.positions.some(p => p.qty)) { state.positions.forEach(p => closePos(p, 'MTM Target')); TA.ui.toast('MTM target hit – all positions closed', 'success'); }
      save();
      const m = document.getElementById('mtm'); if (!m) return;
      m.textContent = TA.ui.inr(mtm.toFixed(2)); m.className = 'mtm-box ' + (mtm >= 0 ? 'up' : 'down');
      const pos = state.positions.filter(p => p.qty || p.realised);
      document.getElementById('posBody').innerHTML = pos.length ? pos.map(p => `<tr>
        <td>${p.name}</td><td>${p.qty}</td><td>${p.avg}</td><td>${p.qty ? (TA.feed.ltp(p.key) ?? '-') : '-'}</td>
        <td>${p.qty ? `${p.sl ?? '-'} / ${p.tgt ?? '-'}` : '-'}</td>
        <td class="${p.pnl >= 0 ? 'up' : 'down'}">${p.pnl.toFixed(2)}</td>
        <td>${p.qty ? `<button class="btn btn-ghost btn-sm" data-exit="${p.key}">Exit</button>` : ''}</td></tr>`).join('')
        : '<tr><td colspan="7" class="empty">No positions</td></tr>';
      document.getElementById('ordBody').innerHTML = state.orders.length ? state.orders.slice(0, 15).map(o => `<tr>
        <td>${new Date(o.t).toLocaleTimeString('en-IN')}</td><td><span class="${o.side === 'BUY' ? 'up' : 'down'}">${o.side}</span> ${TA.ui.esc(o.name)}</td>
        <td>${o.qty}</td><td>${o.price}</td><td><span class="tag ${o.status === 'COMPLETE' ? 'tag-green' : 'tag-grey'}">${o.status}</span></td></tr>`).join('')
        : '<tr><td colspan="5" class="empty">No orders</td></tr>';
    };

    const quick = (type) => {
      const off = strikeOffset(type === 'CE' ? fav.callStrike : fav.putStrike) ?? 0;
      place(atm() + off * step(), type, 'BUY');
    };
    const closeAll = () => { if (fav.closeAllF6 === 'Disabled') return; state.positions.forEach(p => closePos(p, 'Close all')); save(); renderSide(); TA.ui.toast('All positions closed'); };
    const cancelAll = () => { if (fav.cancelAllF7 === 'Disabled') return; state.orders.forEach(o => { if (o.status === 'OPEN') o.status = 'CANCELLED'; }); save(); renderSide(); TA.ui.toast('All open orders cancelled'); };

    document.getElementById('tSym').onchange = (e) => { sym = e.target.value; TA.feed.init(sym); renderChain(); };
    document.getElementById('tLots').onchange = (e) => { lots = Math.max(1, +e.target.value || 1); };
    document.getElementById('mtmSL').oninput = (e) => { mtmSL = +e.target.value || ''; };
    document.getElementById('mtmTGT').oninput = (e) => { mtmTGT = +e.target.value || ''; };
    document.getElementById('quickCE').onclick = () => quick('CE');
    document.getElementById('quickPE').onclick = () => quick('PE');
    document.getElementById('closeAll').onclick = closeAll;
    document.getElementById('cancelAll').onclick = cancelAll;
    document.getElementById('chainBody').onclick = (e) => { const b = e.target.closest('[data-o]'); if (b) { const [k, t, s] = b.dataset.o.split('|'); place(+k, t, s); } };
    document.getElementById('posBody').onclick = (e) => { const b = e.target.closest('[data-exit]'); if (b) { closePos(state.positions.find(p => p.key === b.dataset.exit), 'Manual'); save(); renderSide(); } };

    TA.tradeKeys = (e) => {
      if (['INPUT', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowUp') { e.preventDefault(); quick('CE'); }
      if (e.key === 'ArrowDown') { e.preventDefault(); quick('PE'); }
      if (e.key === 'F6') { e.preventDefault(); closeAll(); }
      if (e.key === 'F7') { e.preventDefault(); cancelAll(); }
    };
    document.addEventListener('keydown', TA.tradeKeys);

    renderChain(); renderSide();
    TA.feed.listeners.add(() => { if (document.getElementById('chainBody')) { renderChain(); renderSide(); } });
    TA.feed.start();
  });
  return html;
};
