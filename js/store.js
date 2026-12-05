// LocalStorage-backed store (swap with real API calls later)
TA.store = (function () {
  const KEY = 'tradeadda:';
  const get = (k, def) => {
    try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : def; } catch { return def; }
  };
  const set = (k, v) => localStorage.setItem(KEY + k, JSON.stringify(v));

  const DEFAULT_FAV = {
    theme: 'light',
    segment: 'Options', symbol: 'BANKNIFTY', productType: 'Margin', orderType: 'Market Protection', marketProtection: '5%',
    callStrike: 'ATM', putStrike: 'ATM', showPositions: 'F&O positions only', showLtpGraph: 'Yes, Show Graphical View',
    ltpGraphType: 'Range bar', positionView: 'All positions', bidAsk: 'No, Do not show',
    closeAllF6: 'Enabled', cancelAllF7: 'Enabled',
    slEnabled: false, slValue: '', slUnit: 'Points', slType: 'Static Stoploss',
    tgtEnabled: false, tgtValue: '', tgtUnit: 'Points',
    assetWise: [],
    closeOrderType: 'Market Protection',
    closeProtection: { indexOptions: 15, stockOptions: 15, indexFutures: 0.75, stockFutures: 1.5 }
  };

  const uid = () => Math.random().toString(36).slice(2, 10).toUpperCase();

  return {
    uid,
    DEFAULT_FAV,
    getFav: () => Object.assign({}, DEFAULT_FAV, get('fav', {})),
    saveFav: (f) => set('fav', f),
    resetFav: () => { set('fav', DEFAULT_FAV); return { ...DEFAULT_FAV }; },

    getBrokers: () => get('brokers', []),
    saveBrokers: (b) => set('brokers', b),

    getDitto: () => get('ditto', { parent: null, maxChild: 7, maxMultiplier: 4, children: [] }),
    saveDitto: (d) => set('ditto', d),

    getIps: () => get('ips', []),
    saveIps: (i) => set('ips', i),

    getSubs: () => get('subs', []),
    saveSubs: (s) => set('subs', s),

    getTrade: () => get('trade', { positions: [], orders: [] }),
    saveTrade: (t) => set('trade', t),

    clearAll: () => Object.keys(localStorage).filter(k => k.startsWith(KEY)).forEach(k => localStorage.removeItem(k))
  };
})();
