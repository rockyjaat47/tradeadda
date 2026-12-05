// Per-user store: localStorage cache, synced to Supabase (user_state.data) by TA.auth
TA.store = (function () {
  let ns = 'guest';
  const DATA_KEYS = ['fav', 'brokers', 'ditto', 'ips', 'trade'];
  const k = (key) => `tradeadda:${ns}:${key}`;
  const get = (key, def) => {
    try { const v = localStorage.getItem(k(key)); return v ? JSON.parse(v) : def; } catch { return def; }
  };
  const set = (key, v) => {
    localStorage.setItem(k(key), JSON.stringify(v));
    if (ns !== 'guest' && TA.auth) TA.auth.schedulePush();
  };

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
    setNamespace: (id) => { ns = id || 'guest'; },
    namespace: () => ns,
    exportAll: () => Object.fromEntries(DATA_KEYS.map(key => [key, get(key, null)]).filter(([, v]) => v !== null)),
    importAll: (data) => DATA_KEYS.forEach(key => {
      if (data[key] !== undefined) localStorage.setItem(k(key), JSON.stringify(data[key]));
    }),

    getFav: () => Object.assign({}, DEFAULT_FAV, get('fav', {})),
    saveFav: (f) => set('fav', f),
    resetFav: () => { set('fav', DEFAULT_FAV); return JSON.parse(JSON.stringify(DEFAULT_FAV)); },

    getBrokers: () => get('brokers', []),
    saveBrokers: (b) => set('brokers', b),

    getDitto: () => get('ditto', { parent: null, maxChild: 0, maxMultiplier: 4, children: [] }),
    saveDitto: (d) => set('ditto', d),

    getIps: () => get('ips', []),
    saveIps: (i) => set('ips', i),

    getTrade: () => get('trade', { positions: [], orders: [] }),
    saveTrade: (t) => set('trade', t),

    clearAll: () => Object.keys(localStorage).filter(key => key.startsWith(`tradeadda:${ns}:`)).forEach(key => localStorage.removeItem(key))
  };
})();
