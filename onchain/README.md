# Rialytic contracts

Yes or No prediction markets for Base Sepolia, using a free test token with no value.

| Contract | Job |
|---|---|
| `TestToken` | ERC-20 play money. Anyone can claim 1,000 tRIAL a day |
| `PredictionMarket` | Takes bets, settles markets and pays winners |

## Live on Base Sepolia

| Contract | Address |
|---|---|
| TestToken | [`0xCC0ee112382F730Eec9959467Aa70C7eF628B75d`](https://base-sepolia.blockscout.com/address/0xCC0ee112382F730Eec9959467Aa70C7eF628B75d#code) |
| PredictionMarket | [`0x759BB9bE2Fa204A786eC29FFB5a96022eB84F577`](https://base-sepolia.blockscout.com/address/0x759BB9bE2Fa204A786eC29FFB5a96022eB84F577#code) |

Both are verified on Sourcify, so the source code can be read on the explorer.

## How a market works

1. People bet Yes or No until the market closes. All bets go into one pool.
2. The market is settled.
3. Winners share the whole pool in proportion to their bets. There are no fees.

If nobody backed the winning side, or nobody settles the market within 3 days, every bet is refunded.

## Who decides the result

**Price markets** ("Will ETH be above $4,000 on Friday?") are settled by Chainlink data, and anyone can trigger it. The caller names a Chainlink round, and the contract checks that this round was the current one at the deciding moment and that the next round came later. Only one round can pass, so nobody can pick a price that suits them. Prices more than 2 hours old are refused.

**Event markets** are settled by the contract owner. Bettors have to trust the owner to report the true result. The owner can't take bets out, and if the owner disappears, anyone can trigger refunds.

## Tests

```bash
npm install
npm test
```

The tests cover payouts, refunds, timing, permissions and choosing the wrong price round. A fuzz test also places 500 sets of random bets and checks that the contract can always pay what it owes.

These contracts haven't been audited and are for test tokens only.
