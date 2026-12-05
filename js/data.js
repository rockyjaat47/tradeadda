// Static reference data for TradeAdda
window.TA = window.TA || {};

TA.BROKERS = [
  'ALICE BLUE-V2', 'DHAN', 'FINVASIA', 'FLAT TRADE-V2', 'FYERS-V2',
  'JAINAM XTS DMA - SERVER A', 'JAINAM XTS DMA - SERVER B', 'JAINAM XTS DMA - SERVER D',
  'JAINAM XTS - SERVER A', 'JAINAM XTS - SERVER B', 'JAINAM XTS - SERVER C',
  'KOTAK NEO V2', 'MSTOCK', 'NUBRA', 'PROSTOCKS', 'RUPEEZY', 'TRADE SMART VERSION 2.0',
  'UPSTOX-V2', 'ZEBU', 'ZERODHA-V2 *'
];

TA.DITTO_BROKERS = ['Upstox V2', 'Dhan', 'Tradesmart 2.0', 'Fyers V2', 'Zerodha V2', 'Kotak Neo V2', 'Finvasia', 'Mstock', 'Flat trades'];

// Which connectivity model each broker uses (for static IP requirement)
TA.BROKER_MODEL = {
  'TRADE SMART VERSION 2.0': 'HOSTING', 'UPSTOX-V2': 'HOSTING', 'DHAN': 'HOSTING', 'MSTOCK': 'HOSTING',
  'ZERODHA-V2 *': 'STATIC IP', 'FLAT TRADE-V2': 'STATIC IP', 'FYERS-V2': 'STATIC IP', 'ALICE BLUE-V2': 'STATIC IP'
};

TA.SYMBOLS = {
  BANKNIFTY: { spot: 51840, step: 100, lot: 30 },
  NIFTY: { spot: 24580, step: 50, lot: 75 },
  FINNIFTY: { spot: 23690, step: 50, lot: 65 },
  MIDCPNIFTY: { spot: 12840, step: 25, lot: 120 },
  SENSEX: { spot: 80950, step: 100, lot: 20 },
  BANKEX: { spot: 58720, step: 100, lot: 30 },
  FOCIT: { spot: 21450, step: 50, lot: 60 }
};

TA.PLANS = [
  {
    id: 'go', name: 'Go Adda', months: 1, perMonth: 1599, brokers: 7,
    features: ['Basket Order', 'Place Unlimited Qty', 'All Market Order', 'MTM Target And SL', 'Take trade on single click',
      'Multiple Broker at single place (1 Broker at a time)', 'Close All Positions', 'Trailing SL & Manual SL', 'Live MTM update',
      'Predefined Auto SL & Target', 'Limit order', 'LTP Limit order', 'Keyboard Shortcuts', 'Email Support Only']
  },
  {
    id: 'plus', name: 'Go Adda Plus', months: 3, perMonth: 1533, brokers: 5, popular: true,
    features: ['MTM Target And SL', 'Take trade on single click', 'Multiple Broker at single place (1 Broker at a time)',
      'Close All Positions', 'Trailing SL & Manual SL', 'Live MTM update', 'Predefined Auto SL & Target', 'Limit order',
      'LTP Limit order', 'Keyboard Shortcuts', 'Basket Order', 'Place Unlimited Qty', 'All Market Order']
  },
  {
    id: 'annual', name: 'Go Adda Annual', months: 12, perMonth: 1167, brokers: 7,
    features: ['LTP Limit order', 'Keyboard Shortcuts', 'Basket Order', 'Place Unlimited Qty', 'All Market Order',
      'MTM Target And SL', 'Take trade on single click', 'Multiple Broker at single place (1 Broker at a time)',
      'Close All Positions', 'Trailing SL & Manual SL', 'Live MTM update', 'Predefined Auto SL & Target', 'Limit order', 'Email Support Only']
  }
];

TA.PROMOS = [
  { code: 'MEGA200', text: 'Get Go Adda Annual Plan at ₹4,999/- (For First 200 Members)', price: 4999, used: 0.45 },
  { code: 'MEGA26', text: 'Get Go Adda Annual Plan at ₹7,999/-', price: 7999, used: 0.05 }
];

TA.STATIC_IP_PLANS = [
  { id: 'ip1', name: 'Static IP Monthly', months: 1, price: 499, features: ['Dedicated IPv6 address', 'Use with multiple different brokers', 'Auto attach to brokers', 'TradeAdda usage only'] },
  { id: 'ip12', name: 'Static IP Annual', months: 12, price: 399, popular: true, features: ['Dedicated IPv6 address', 'Use with multiple different brokers', 'Auto attach to brokers', 'Priority support'] }
];

TA.DITTO_PLAN = {
  name: 'Go Ditto', price: 999, months: 1,
  features: ['Multiply up to 4X', 'Fastest Replication', 'F&O supported for NSE & BSE', 'Pause / resume any child anytime']
};

// Payment instructions shown at checkout (admin can edit in Admin → Site content)
TA.PAYMENT = {
  upi: '',
  payee: 'TradeAdda',
  note: 'Pay the total via UPI and enter the UTR / transaction ID. Your plan is activated after admin verifies the payment.'
};

TA.DISCLAIMER = [
  'Information on this website is collected from sources believed to be reliable, but its accuracy or completeness is not guaranteed. Opinions and estimates may change without notice. Nothing here is a recommendation or solicitation to buy or sell any security, and it does not consider your individual financial situation or needs.',
  'All content, prices, analyses and messages on TradeAdda are general market information for educational purposes only and are not investment advice. Do your own research before trading. TradeAdda is not liable for any loss arising directly or indirectly from use of this information.'
];
TA.NOTE = [
  'We are not a SEBI registered advisor and are not responsible for your trading profits or losses. Please consult your investment advisor.',
  'Monthly subscription means 30 days of subscription period.',
  'All plans are subject to 18% GST.'
];
