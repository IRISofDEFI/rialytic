# Rialytic

**Live token prices across six blockchains, and Yes or No bets on real events using free test tokens.**

**Open it:** [rialytic.vercel.app](https://rialytic.vercel.app). No sign-up needed.

![A token page in Rialytic, with a candlestick chart, latest trades and warning signs](docs/token-page.jpg)

Rialytic has two parts:

1. **A token screener.** It shows which tokens people are trading right now on Ethereum, Solana, Base, BNB Chain, Arbitrum and Polygon. For each token it shows the price chart, live trades and simple warning signs.
2. **A prediction market.** You bet Yes or No on a question such as "Will ETH be above $4,000 on Friday?". Bets use tRIAL, a free test token with no money value, on the Base Sepolia test network. Winners share the pool.

You can look at prices without a wallet. You only need a wallet to place bets.

---

## Contents

- [Using the token screener](#using-the-token-screener)
- [Using the prediction market](#using-the-prediction-market)
- [How results are decided](#how-results-are-decided)
- [For developers](#for-developers)
- [Questions](#questions)

---

## Using the token screener

![The token list, showing trending pairs with price changes, volume and liquidity](docs/token-list.jpg)

### Find tokens

1. Open [rialytic.vercel.app](https://rialytic.vercel.app). The **Tokens** tab opens first.
2. Pick a list at the top left:
   - **Trending:** what people are trading most right now
   - **New:** pairs that were created recently
   - **Top volume:** the most money traded in 24 hours
3. Pick a chain, such as **Solana** or **Base**, or keep **All chains**.
4. Tick **Over $50K liquidity only** to hide small pools, where prices are easy to move.
5. Click any column heading, such as **24h** or **Liquidity**, to sort by it. Click again to reverse the order.
6. Click **Show more** at the bottom for more pairs.

### Search

Type a token name, symbol or contract address in the search box at the top, then pick a result. Press <kbd>/</kbd> on your keyboard to jump to the search box.

### Read a token page

Click any token to open its page. You'll see:

| Part | What it tells you |
|---|---|
| **Top strip** | Price, 24-hour change, volume, liquidity, market cap and how old the pair is |
| **Chart** | Price candles. Choose **5m**, **15m**, **1h**, **4h** or **1d** for the length of each candle. Hover over a candle to see its open, high, low and close |
| **Latest trades** | Each recent buy and sell, with the wallet that made it. **View** opens the trade on a block explorer |
| **Warning signs** | Simple checks for risk (see below) |
| **Buying and selling** | Number of buys and sells in the last 5 minutes, 1 hour, 6 hours and 24 hours |
| **Details** | Token and pool addresses, total value and number of holders |

Prices refresh on their own while the page is open.

### Warning signs

Rialytic checks each token for common signs of risk:

- **Low liquidity:** little money in the pool, so a single trade can move the price a lot
- **Very new pair:** no history yet
- **Nobody is selling:** many buys and almost no sells can mean holders can't sell (a "honeypot")
- **Low volume:** hardly anyone is trading it
- **A few wallets hold most of it:** they could sell all at once
- **More tokens can be created, or wallets frozen:** the creator still has that power

A token that passes every check can still be a scam. These checks are a starting point, not advice.

### Watchlist

Click the **star** next to a token, or **Watch** on its page. Open **Watchlist** at the top to see all your saved tokens. The list is saved in your browser, so it stays on this device only.

### Light or dark

Click the **sun or moon button** next to the search box to switch between light and dark. Your choice is remembered.

---

## Using the prediction market

![The predictions page, with Rialytic's own questions at the top and live odds from Polymarket below](docs/predictions.jpg)

The **Predictions** tab has two sections:

- **Bet with test tokens:** Rialytic's own questions. You can bet on these.
- **Live odds on real events:** what people expect right now on [Polymarket](https://polymarket.com), grouped by Sports, Crypto, Politics and Culture. These are only to read.

### What you need

- **A wallet in your browser**, such as [MetaMask](https://metamask.io), Rabby or Coinbase Wallet. On a phone, open Rialytic inside your wallet app's browser.
- **A little Base Sepolia ETH** to pay network fees. It is free test ETH, and a tiny amount covers many bets.
- **tRIAL test tokens**, which you claim free inside Rialytic.

Rialytic never asks for your recovery phrase or private key. Never type them into any website.

### Step 1: Connect your wallet

1. Click **Connect wallet** at the top right.
2. Pick your wallet, then approve the request in it.
3. If you see **Switch to Base Sepolia**, click it and approve. If your wallet asks to add the network, approve that too. These are the network details, in case you need to add it yourself:

   | Setting | Value |
   |---|---|
   | Network name | Base Sepolia |
   | RPC URL | `https://sepolia.base.org` |
   | Chain ID | `84532` |
   | Currency symbol | ETH |
   | Block explorer | `https://sepolia.basescan.org` |

### Step 2: Get free test ETH

Get Base Sepolia ETH from a faucet. The [Base faucet list](https://docs.base.org/get-started/get-funds) links to several free ones. Paste your wallet address, request the ETH, and wait a minute for it to arrive.

### Step 3: Claim free tRIAL

1. Go to **Predictions**.
2. In the **Your test tokens** box, click **Claim 1,000 free** and approve in your wallet.
3. After a few seconds, 1,000 tRIAL appear in the box. You can claim again every 24 hours.

### Step 4: Place a bet

1. Click a question under **Bet with test tokens**.
2. Read **How it's decided** to see exactly what makes Yes or No win.
3. Choose **Yes** or **No**.
4. Type an amount in **Amount in tRIAL**, or click one of the quick amounts. The smallest bet is 1 tRIAL.
5. Click **Bet Yes** or **Bet No**. Your wallet asks you to approve twice:
   - **Allow tRIAL:** lets the contract take exactly this amount, and no more
   - **Place your bet:** sends the bet
6. When you see "Bet placed", your bet is in. The odds bar updates to include it.

You can bet more than once, on either side, until betting closes. The time left is shown on each question.

### Step 5: Wait for the result

After betting closes, the question waits for its result. The page shows when the result is due.

- **Price questions** can be settled by anyone after that time. Click **Settle with Chainlink** and approve. The contract checks the real price from Chainlink.
- **Event questions** are settled by the owner once the real result is known.

### Step 6: Collect your winnings

1. Open **My bets** at the top to see every question you bet on.
2. If your side won, click **Collect** and approve. The tRIAL goes to your wallet.

Winners share the whole pool, in proportion to how much each person bet. There are no fees.

**Example:** Ann bets 100 on Yes and Ben bets 300 on No, so the pool is 400. If Yes wins, Ann gets all 400. If No wins, Ben gets all 400. If Cat had also bet 100 on Yes, Ann and Cat would share a pool of 500 when Yes wins, so 250 each.

### When you get a refund

You get your tRIAL back if:

- nobody bet on the winning side, or
- nobody settles the question within 3 days after the result was due. Anyone can then click **Start refunds**.

### Adding questions (owner only)

The wallet that owns the contract sees **Manage questions** on the Predictions page. There it can:

- **Add a price question:** pick ETH or BTC, a target price, when betting closes and when the result is checked. The result time must be at least 1 hour after betting closes.
- **Add an event question:** write a Yes or No question and its times. **Ideas from live events** suggests questions from Polymarket.
- **Settle event questions** as Yes, No or Refund.

---

## How results are decided

**Price questions use Chainlink**, a trusted source of crypto prices on the blockchain. Whoever settles a question has to name a Chainlink price update, and the contract checks that it was the last update before the result time. Only one update can pass that check, so nobody can choose a price that suits them. Prices more than 2 hours old are refused.

**Event questions are settled by the owner.** Bettors have to trust the owner to report the real result. The owner can't take anyone's bets, and if the owner disappears, everyone can get a refund after 3 days.

The contracts are public and verified, so anyone can read the code:

| Contract | Address on Base Sepolia |
|---|---|
| TestToken (tRIAL) | [`0xCC0ee112382F730Eec9959467Aa70C7eF628B75d`](https://base-sepolia.blockscout.com/address/0xCC0ee112382F730Eec9959467Aa70C7eF628B75d#code) |
| PredictionMarket | [`0x759BB9bE2Fa204A786eC29FFB5a96022eB84F577`](https://base-sepolia.blockscout.com/address/0x759BB9bE2Fa204A786eC29FFB5a96022eB84F577#code) |

More detail is in the [contracts README](onchain/README.md).

---

## For developers

### Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Lightweight Charts by TradingView, wagmi, viem and TanStack Query. The contracts use Solidity 0.8.28, OpenZeppelin 5 and Hardhat 3.

### Data sources

- **Prices, charts and trades:** [GeckoTerminal](https://www.geckoterminal.com)'s free public API
- **Live event odds:** Polymarket's public API
- **Settlement prices:** Chainlink's ETH/USD and BTC/USD feeds on Base Sepolia

GeckoTerminal allows only a few requests a minute without a key, so the app is built around that limit:

1. The server caches each answer, so all visitors share one request.
2. The server route only passes on the requests this app makes, so it can't be used as an open proxy.
3. Saved answers expire, so old prices are never shown as live.
4. If the server is refused, the visitor's browser asks GeckoTerminal directly.
5. If that fails too, the last prices stay on screen and the app tries again.

### Where things are

| Path | Job |
|---|---|
| `src/app/` | Pages and the cached data route |
| `src/lib/market.ts` | Allowed requests, and turning API answers into typed data |
| `src/lib/signs.ts` | Warning sign rules |
| `src/lib/server.ts`, `src/lib/load.ts` | Cached server requests and the browser fallback |
| `src/lib/onchain.ts` | Contract addresses, payout sums and finding the right Chainlink round |
| `src/lib/events.ts` | Polymarket events |
| `src/components/use-market.ts` | Reading the contracts and sending transactions |
| `src/components/chart.tsx` | The candlestick chart |
| `onchain/` | Solidity contracts and their tests |
| `tests/` | Tests for the app's logic |

### Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/IRISofDEFI/rialytic.git
cd rialytic
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000). No API keys are needed.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app with live reload |
| `npm test` | Runs the logic tests |
| `npm run typecheck` | Checks the TypeScript |
| `npm run build`, then `npm start` | Builds and runs the production version |

### Test the contracts

```bash
cd onchain
npm install
npm test
```

The tests cover payouts, refunds, timing, permissions and wrong price updates. A fuzz test places 500 sets of random bets and checks the contract can always pay what it owes.

### Deploy your own contracts

1. Run `npm run dev` and open [http://localhost:3000/deploy](http://localhost:3000/deploy). This page only exists on your computer.
2. Connect a wallet that has Base Sepolia ETH.
3. Click **Start** and approve both contracts in your wallet. Your wallet signs, so no private key is ever typed into a file.
4. Put the two new addresses in a `.env.local` file:

   ```bash
   NEXT_PUBLIC_TOKEN=0x...
   NEXT_PUBLIC_MARKET=0x...
   ```

5. Restart `npm run dev`. The wallet you deployed from is the owner and can add questions.

To use your own RPC, add `NEXT_PUBLIC_RPC=https://...` to `.env.local`.

### Earlier version

Rialytic began as two cost calculators for blockchain builders. They are kept in the `calculators` branch.

---

## Questions

**Is this real money?**
No. tRIAL and Base Sepolia ETH are test tokens with no value. You can't sell them for money.

**Why don't my tRIAL show in my wallet?**
They are there, but your wallet may not list them yet. Import the token using the TestToken address above.

**The page says I need Base Sepolia.**
Click **Switch to Base Sepolia** next to your wallet address, then approve in your wallet.

**My transaction failed.**
Rialytic explains the reason under the button. The most common ones are not enough test ETH for fees, betting already closed, or a result that isn't ready yet.

**The site won't open on my mobile network.**
Some mobile networks can't look up `vercel.app` addresses. Try Wi-Fi, or set your phone's private DNS to `dns.google`.

**Is it audited?**
No. The contracts are tested but not audited, and are for test tokens only.

---

*For information only. Nothing here is financial advice.*
