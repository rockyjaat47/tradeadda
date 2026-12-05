# TradeAdda

One-click options trading dashboard for NSE & BSE traders: favourite settings, broker management, Ditto copy trading, static IP and plans.

**Live:** https://rockyjaat47.github.io/tradeadda/

## Run locally

```bash
python3 -m http.server 5173
```

Open http://localhost:5173

## Notes

- Pure HTML/CSS/JS, no build step. Responsive for mobile, tablet and desktop.
- Data is stored in the browser (localStorage). The trade window uses simulated prices and paper orders — no real broker, payment or backend is connected yet.
- Theme colours live at the top of `css/style.css` (`:root`).
