# Rialytic

Live token prices across chains, plus prediction markets with test tokens.

## What it does

- **Token list:** trending, new and top-volume pairs on Ethereum, Solana, Base, BNB Chain, Arbitrum and Polygon
- **Token page:** candlestick chart, latest trades, buying and selling activity, holders
- **Warning signs:** checks liquidity, pool age, whether people can sell, who holds the supply, and whether more tokens can be created
- **Search** by name or address, and a **watchlist** saved on your device
- **Predictions:** live odds on real events from [Polymarket](https://polymarket.com), and Yes or No bets on Base Sepolia with a free test token that has no value. [How the contracts work](onchain/README.md)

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
| `src/lib/onchain.ts` | Contract addresses, payout sums, and finding the right Chainlink round |
| `src/components/use-market.ts` | Reading the contracts and sending transactions |
| `onchain/` | The Solidity contracts and their tests |
| `src/components/chart.tsx` | The candlestick chart |

Built with Next.js, React, TypeScript, Tailwind CSS, Solidity, Hardhat, wagmi, viem and Lightweight Charts by TradingView.

## Run it

```bash
npm install
npm run dev
npm test
```

No keys are needed. To deploy your own contracts, open `/deploy` while running `npm run dev`. Your wallet signs, so no private key is ever typed into a file.

## Earlier version

Rialytic began as two cost calculators for blockchain builders. They are kept in the `calculators` branch.

*For information only, not financial advice.*
