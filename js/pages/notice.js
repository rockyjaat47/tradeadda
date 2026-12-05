TA.pages = TA.pages || {};

TA.pages.notice = function () {
  const models = [
    ['Tradesmart V2', 'HOSTING (OPTION 2)'], ['Upstox V2', 'HOSTING (OPTION 2)'], ['Dhan', 'HOSTING (OPTION 2)'], ['Mstock', 'HOSTING (OPTION 2)'],
    ['Zerodha V2', 'STATIC IPV6 (OPTION 1)'], ['Flattrade V2', 'STATIC IPV6 (OPTION 1)'], ['Fyers V2', 'STATIC IPV6 (OPTION 1)'], ['Alice Blue V2', 'STATIC IPV6 (OPTION 1)']
  ];
  const sec = (n, title, body) => `<div class="card accent-left notice-card"><h4>${n}. ${title}</h4>${body}</div>`;
  return `
  <div class="card"><div class="notice-head">🔔 New SEBI API Trading Rules – What You Need to Know <span class="chip-outline">From 1st April 2026</span></div></div>
  ${sec(1, 'What is changing from April 1st?', `
    <p>From <b>1st April 2026</b>, SEBI's new framework for <b>Retail Algorithmic Trading (API Trading)</b> applies.</p>
    <p>Every API order must now either:</p>
    <ul class="check-list"><li>Originate from a registered static IP</li><li>Be routed via a registered fintech partner (like TradeAdda)</li></ul>`)}
  ${sec(2, 'Where does TradeAdda stand?', `
    <p>TradeAdda is:</p><span class="tag tag-green">✓ REGISTERED ALGO VENDOR WITH NSE &amp; BSE</span>
    <p>So you can keep using API trading through TradeAdda in a fully compliant way.</p>`)}
  ${sec(3, 'The 2 allowed ways to place API orders', `
    <p>Exchanges allow <b>2 models</b>:</p>
    <div class="grid grid-2">
      <div class="option-box"><span class="tag tag-green">OPTION 1</span><h4 style="margin:10px 0">Static IP Model</h4>
        <ul class="arrow-list"><li>Trade with a fixed (static) IP provided by <b>TradeAdda</b></li><li>All orders route through your allotted static IP</li></ul></div>
      <div class="option-box"><span class="tag tag-grey">OPTION 2</span><h4 style="margin:10px 0">Broker Hosting Model</h4>
        <ul class="arrow-list"><li>TradeAdda is hosted <b>inside the broker's infrastructure</b></li><li>Orders go directly through broker hosting</li></ul></div>
    </div>`)}
  ${sec(4, 'Which brokers are supported?', `<div>${models.map(m => `<span class="chip-outline">${m[0]}</span>`).join('')}</div><p class="help">More brokers will be added over the next 2–3 months.</p>`)}
  ${sec(5, 'Which broker uses which model?', `<table><thead><tr><th>Broker</th><th>Model</th></tr></thead><tbody>
    ${models.map(m => `<tr><td>${m[0]}</td><td><span class="tag ${m[1].startsWith('HOST') ? 'tag-green' : 'tag-red'}">${m[1]}</span></td></tr>`).join('')}</tbody></table>`)}
  ${sec(6, 'Do I need to buy a Static IP?', `<p>Only if your broker uses Option 1 (Static IP Model).</p>
    <ul class="arrow-list"><li>The static IP must be purchased from TradeAdda</li><li>Personal or external IPs cannot be used</li></ul>
    <a class="btn btn-primary btn-sm" href="#/static-ip/plans">View Static IP plans</a>`)}
  ${sec(7, 'Can I use the same IP for multiple brokers?', `
    <ul class="arrow-list"><li><b>YES</b> — if the brokers are different (1 Zerodha + 1 Fyers + 1 Flattrade → 1 IP)</li>
    <li><b>NO</b> — for multiple accounts on the same broker (2 Zerodha accounts → 2 IPs, or use a broker family account)</li></ul>
    <p class="help">The IP is for TradeAdda usage only.</p>`)}
  ${sec(8, 'Will my trading be affected?', `<p>If everything works as expected, no. Keep your broker's own app ready as a backup for the first few working days while brokers finalise their setup.</p>`)}
  <div class="card" style="background:var(--primary-softer)"><b>Important:</b> The final broker list and their models will be confirmed after testing. Thank you for your patience and support. 💚</div>`;
};
