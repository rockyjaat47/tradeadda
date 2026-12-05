TA.pages = TA.pages || {};

TA.FAV_OPTIONS = (() => {
  const strikes = (callSide) => ['None', ...[6, 5, 4, 3, 2, 1].map(n => `ATM - ${n} (${callSide ? 'ITM' : 'OTM'})`), 'ATM',
    ...[1, 2, 3, 4, 5, 6].map(n => `ATM + ${n} (${callSide ? 'OTM' : 'ITM'})`)];
  return {
    segment: ['None', 'Options', 'Futures'],
    symbol: ['None', ...Object.keys(TA.SYMBOLS)],
    productType: ['Margin', 'Intraday'],
    orderType: ['Market Protection', 'Limit at LTP', 'Limit Order'],
    marketProtection: Array.from({ length: 15 }, (_, i) => `${i + 1}%`),
    callStrike: strikes(true),
    putStrike: strikes(false),
    showPositions: ['All positions', 'F&O positions only', 'Equity positions only'],
    showLtpGraph: ['Yes, Show Graphical View', 'No, Do not show'],
    ltpGraphType: ['Line Chart View', 'Range bar'],
    positionView: ['All positions', 'Asset Wise'],
    bidAsk: ['No, Do not show', 'Yes, Show 1 bid and ask'],
    closeAllF6: ['Enabled', 'Disabled'],
    cancelAllF7: ['Enabled', 'Disabled']
  };
})();

TA.pages.favourite = function () {
  let f = TA.store.getFav();
  const O = TA.FAV_OPTIONS;
  const sel = TA.ui.select;
  const fld = (label, name, extra = '') => `<div class="field"><label>${label}</label>${sel(name, O[name], f[name], extra)}</div>`;

  const assetRows = () => f.assetWise.length ? `<table style="margin-top:10px"><thead><tr><th>Asset</th><th>Stoploss</th><th>Target</th><th></th></tr></thead><tbody>
    ${f.assetWise.map((a, i) => `<tr><td><b>${TA.ui.esc(a.asset)}</b></td>
      <td>${a.sl ? `${a.sl} ${a.slUnit}` : '-'}</td><td>${a.tgt ? `${a.tgt} ${a.tgtUnit}` : '-'}</td>
      <td><button type="button" class="btn btn-ghost btn-sm" data-rm-asset="${i}">Remove</button></td></tr>`).join('')}</tbody></table>` : '';

  const html = `
  <form id="favForm">
    <div class="card">
      <div class="card-title">Platform Settings</div>
      <div class="grid grid-4"><div class="field"><label>Theme Mode</label>${sel('theme', ['light', 'dark'], f.theme)}</div></div>
    </div>

    <div class="card">
      <div class="card-title">TradeAdda Favourite Setting</div>
      <div class="grid grid-5">
        ${fld('Segment', 'segment')}${fld('Symbol', 'symbol')}${fld('Product Type', 'productType')}${fld('Order Type', 'orderType')}
        ${fld('Market Protection %', 'marketProtection', f.orderType !== 'Market Protection' ? 'disabled' : '')}
        ${fld('Call Strike Price', 'callStrike', f.segment !== 'Options' ? 'disabled' : '')}
        ${fld('Put Strike Price', 'putStrike', f.segment !== 'Options' ? 'disabled' : '')}
        ${fld('Show Positions', 'showPositions')}${fld('Show LTP Graphical Details', 'showLtpGraph')}
        ${fld('Type LTP Graphical Details', 'ltpGraphType', f.showLtpGraph.startsWith('No') ? 'disabled' : '')}
        ${fld('Position View', 'positionView')}${fld('Show Bid and Ask level', 'bidAsk')}
        ${fld('Close All Positions / F6', 'closeAllF6')}${fld('Cancel All Orders / F7', 'cancelAllF7')}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Stoploss / Target</div>
      <div class="grid grid-3">
        <div class="field"><label>Predefined Stoploss</label>
          <div class="inline"><input type="checkbox" class="checkbox" name="slEnabled" ${f.slEnabled ? 'checked' : ''}/>
          <input class="input" name="slValue" type="number" min="0" step="0.05" value="${f.slValue}" ${f.slEnabled ? '' : 'disabled'} />
          <select class="input" name="slUnit" style="width:120px" ${f.slEnabled ? '' : 'disabled'}>${['Points', 'Percentage'].map(o => `<option ${o === f.slUnit ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="help">If predefined stoploss is set, whenever you refresh or reopen the TradeAdda window, <b>all open orders will get the predefined SL from their latest LTP.</b></div></div>
        <div class="field"><label>Type of Stoploss</label>${sel('slType', ['Static Stoploss', 'Trailling Stoploss'], f.slType, f.slEnabled ? '' : 'disabled')}</div>
        <div class="field"><label>Predefined Target</label>
          <div class="inline"><input type="checkbox" class="checkbox" name="tgtEnabled" ${f.tgtEnabled ? 'checked' : ''}/>
          <input class="input" name="tgtValue" type="number" min="0" step="0.05" value="${f.tgtValue}" ${f.tgtEnabled ? '' : 'disabled'} />
          <select class="input" name="tgtUnit" style="width:120px" ${f.tgtEnabled ? '' : 'disabled'}>${['Points', 'Percentage'].map(o => `<option ${o === f.tgtUnit ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="help">If predefined target is set, whenever you refresh or reopen the TradeAdda window, <b>all open orders will get the predefined Target from their latest LTP.</b></div></div>
      </div>
      <div id="assetArea" style="margin-top:14px">
        <button type="button" class="btn btn-outline btn-sm" id="addAssetBtn">+ Add asset wise stoploss and target</button>
      </div>
      <div id="assetList">${assetRows()}</div>
    </div>

    <div class="card">
      <div class="card-title">Close Position Setting</div>
      <div class="grid grid-3"><div class="field"><label>Order type</label>${sel('closeOrderType', ['Market Protection', 'Market Order', 'Limit at LTP'], f.closeOrderType)}</div></div>
      <div id="closeInfo"></div>
    </div>

    <div class="card btn-row" style="justify-content:flex-end">
      <button type="button" class="btn btn-outline" id="resetFav">Reset default setting</button>
      <button class="btn btn-primary">Save favourite setting</button>
    </div>

    <div class="card">
      <div class="card-title">Usage Note</div>
      <p class="help"><b>Reset default selection</b> – resets your selected settings and saves the default settings of the TradeAdda trading page.</p>
      <p class="help"><b>Save favourite selection</b> – saves your selected settings for the TradeAdda trading page.</p>
    </div>
  </form>`;

  setTimeout(() => {
    const form = document.getElementById('favForm');

    const closeInfo = () => {
      const cp = f.closeProtection;
      document.getElementById('closeInfo').innerHTML = form.closeOrderType.value === 'Market Protection'
        ? `<p class="help">If close position order type is set to <b>Market Protection</b>, the following percentages are used for market protection.</p>
           <div class="grid grid-4">${[['Index Options', 'indexOptions'], ['Stock Options', 'stockOptions'], ['Index Futures', 'indexFutures'], ['Stock Futures', 'stockFutures']]
            .map(([l, k]) => `<div class="field"><label>${l} (%)</label><input class="input" type="number" step="0.05" min="0" data-cp="${k}" value="${cp[k]}"/></div>`).join('')}</div>`
        : `<p class="help">Positions will be closed using <b>${TA.ui.esc(form.closeOrderType.value)}</b>.</p>`;
    };
    closeInfo();

    // Live dependent enable/disable
    form.addEventListener('change', (e) => {
      const n = e.target.name;
      if (n === 'theme') TA.applyTheme(e.target.value);
      if (n === 'orderType') form.marketProtection.disabled = e.target.value !== 'Market Protection';
      if (n === 'segment') { form.callStrike.disabled = form.putStrike.disabled = e.target.value !== 'Options'; }
      if (n === 'showLtpGraph') form.ltpGraphType.disabled = e.target.value.startsWith('No');
      if (n === 'slEnabled') ['slValue', 'slUnit', 'slType'].forEach(k => form[k].disabled = !e.target.checked);
      if (n === 'tgtEnabled') ['tgtValue', 'tgtUnit'].forEach(k => form[k].disabled = !e.target.checked);
      if (n === 'closeOrderType') closeInfo();
      if (e.target.dataset.cp) f.closeProtection[e.target.dataset.cp] = +e.target.value;
    });

    // Asset-wise SL / Target
    const area = document.getElementById('assetArea');
    const showAddBtn = () => {
      area.innerHTML = `<button type="button" class="btn btn-outline btn-sm" id="addAssetBtn">+ Add asset wise stoploss and target</button>`;
      document.getElementById('addAssetBtn').onclick = showAssetForm;
    };
    const showAssetForm = () => {
      const free = Object.keys(TA.SYMBOLS).filter(s => !f.assetWise.some(a => a.asset === s));
      area.innerHTML = `<div class="grid grid-5" style="align-items:end">
        <div class="field"><label>Asset</label><select class="input" id="aw_asset"><option value="">Please select asset for separate Stoploss And Target</option>${free.map(s => `<option>${s}</option>`).join('')}</select></div>
        <div class="field"><label>Stoploss</label><div class="inline"><input class="input" id="aw_sl" type="number" min="0"/><select class="input" id="aw_slu" style="width:110px"><option>Points</option><option>Percentage</option></select></div></div>
        <div class="field"><label>Target</label><div class="inline"><input class="input" id="aw_tg" type="number" min="0"/><select class="input" id="aw_tgu" style="width:110px"><option>Points</option><option>Percentage</option></select></div></div>
        <div class="btn-row"><button type="button" class="btn btn-outline btn-sm" id="aw_add">+ Add</button><button type="button" class="btn btn-ghost btn-sm" id="aw_cancel">✕ Cancel</button></div></div>`;
      document.getElementById('aw_cancel').onclick = showAddBtn;
      document.getElementById('aw_add').onclick = () => {
        const asset = document.getElementById('aw_asset').value;
        if (!asset) return TA.ui.toast('Please select an asset', 'error');
        const sl = document.getElementById('aw_sl').value, tgt = document.getElementById('aw_tg').value;
        if (!sl && !tgt) return TA.ui.toast('Enter stoploss or target', 'error');
        f.assetWise.push({ asset, sl, slUnit: document.getElementById('aw_slu').value, tgt, tgtUnit: document.getElementById('aw_tgu').value });
        document.getElementById('assetList').innerHTML = assetRows();
        showAddBtn();
      };
    };
    document.getElementById('addAssetBtn').onclick = showAssetForm;
    document.getElementById('assetList').onclick = (e) => {
      const b = e.target.closest('[data-rm-asset]');
      if (b) { f.assetWise.splice(+b.dataset.rmAsset, 1); document.getElementById('assetList').innerHTML = assetRows(); }
    };

    document.getElementById('resetFav').onclick = () => TA.ui.confirm('Reset default setting', 'All your favourite settings will be replaced with TradeAdda defaults.', () => {
      f = TA.store.resetFav();
      TA.applyTheme(f.theme);
      TA.ui.toast('Default settings restored', 'success');
      TA.router();
    });

    form.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      Object.keys(O).concat(['theme', 'slUnit', 'slType', 'tgtUnit', 'closeOrderType']).forEach(k => { if (form[k] && !form[k].disabled) f[k] = form[k].value; });
      f.slEnabled = form.slEnabled.checked; f.tgtEnabled = form.tgtEnabled.checked;
      f.slValue = fd.get('slValue') ?? f.slValue; f.tgtValue = fd.get('tgtValue') ?? f.tgtValue;
      if (f.slEnabled && !(+f.slValue > 0)) return TA.ui.toast('Enter a valid predefined stoploss', 'error');
      if (f.tgtEnabled && !(+f.tgtValue > 0)) return TA.ui.toast('Enter a valid predefined target', 'error');
      TA.store.saveFav(f);
      TA.ui.toast('Favourite setting saved', 'success');
    };
  });
  return html;
};
