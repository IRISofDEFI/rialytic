# Rialytic

Live token prices across chains, with charts, trades and plain-language warning signs.

## What it does

- **Token list:** trending, new and top-volume pairs on Ethereum, Solana, Base, BNB Chain, Arbitrum and Polygon
- **Token page:** candlestick chart, latest trades, buying and selling activity, holders
- **Warning signs:** checks liquidity, pool age, whether people can sell, who holds the supply, and whether more tokens can be created
- **Search** by name or address, and a **watchlist** saved on your device

Next: prediction markets on Base Sepolia, using test tokens with no value.

## How it works

Market data comes from [GeckoTerminal](https://www.geckoterminal.com)'s public API, which allows only a few requests a minute without a key. The app is built around that limit:

1. The server caches each answer, so all visitors share one request.
2. The cache route only passes on the requests this app makes. Everything else is refused, so it can't be used as an open proxy.
3. If the server is refused, the visitor's browser asks GeckoTerminal directly.
4. If that fails too, the last prices stay on screen and the app tries again.

| File | Job |
|---|---|
| `src/lib/market.ts` | Request rules, and turning API answers into typed data |
| `src/lib/signs.ts` | The warning sign rules |
| `src/lib/server.ts`, `src/lib/load.ts` | Cached server requests, and the browser fallback |
| `src/components/chart.tsx` | The candlestick chart |

Built with Next.js, React, TypeScript, Tailwind CSS and Lightweight Charts by TradingView.

## Run it

```bash
npm install
npm run dev
npm test
```

No keys are needed.

## Earlier version

Rialytic began as two cost calculators for blockchain builders. They are kept in the `calculators` branch.

*For information only, not financial advice.*
