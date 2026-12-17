import assert from "node:assert/strict";
import { test } from "node:test";
import { age, percent, plainPrice, short, usd } from "../src/lib/format.ts";
import { checkPath, parseCandles, parseInfo, parsePools, parseTrades, paths, TIMEFRAMES, type Pool } from "../src/lib/market.ts";
import { warningSigns, worst } from "../src/lib/signs.ts";

const A = "0xa43fe16908251ee70ef74718545e4fe6c5ccec9f";
const check = (request: string) => {
  const u = new URL(request, "http://x/");
  return checkPath(decodeURIComponent(u.pathname.slice(1)), u.searchParams);
};

test("every request the app makes is allowed", () => {
  for (const n of [null, "eth", "polygon_pos"]) {
    for (const v of ["trending", "new", "top"] as const) assert.ok(check(paths.list(v, n, 10)));
  }
  for (const t of TIMEFRAMES) assert.ok(check(paths.candles("eth", A, t)));
  const rest = [paths.search("doge & cat #1"), paths.pool("eth", A), paths.many("eth", [A, A]), paths.info("eth", A), paths.trades("eth", A)];
  for (const p of rest) assert.ok(check(p), p);
});

test("anything else is refused", () => {
  const bad = ["networks", "simple/price", "networks/eth/tokens/x", `networks/eth/pools/${A}/../../x`, "networks/trending_pools?page=11", "networks/trending_pools?evil=1", "search/pools?query="];
  for (const p of bad) assert.equal(check(p), null, p);
  assert.equal(checkPath("networks/eth/pools/../../../../../../secret", new URLSearchParams()), null);
});

test("prices stay short and exact enough", () => {
  assert.equal(plainPrice(1408.12), "1,408.12");
  assert.equal(plainPrice(1.454), "1.4540");
  assert.equal(plainPrice(0.0156172), "0.01562");
  assert.equal(plainPrice(0.00000369002), "0.0₅369");
  assert.equal(plainPrice(0.0000099999), "0.0₄1"); // rounding up drops a zero
  assert.equal(plainPrice(1e-14), "0.0₁₃1");
  assert.equal(plainPrice(0), "0");
});

test("large numbers, percentages and ages", () => {
  assert.equal(short(999_960), "1.00M");
  assert.equal(short(21_772_943), "21.8M");
  assert.equal(usd(null), "–");
  assert.equal(usd(0.4), "<$1");
  assert.equal(percent(4.956), "+5.0%");
  assert.equal(percent(-0.01), "0.0%");
  assert.equal(percent(51607.076), "+51.6K%");
  const now = Date.parse("2026-01-02T00:00:00Z");
  assert.equal(age("2026-01-01T00:00:00Z", now), "1d");
  assert.equal(age("2026-01-03T00:00:00Z", now), "0m");
});

const raw = {
  data: [
    {
      id: `polygon_pos_${A}`,
      attributes: {
        address: A,
        name: "AAA / USDC 0.3%",
        base_token_price_usd: "2",
        price_change_percentage: { h24: "5" },
        transactions: { h24: { buys: 10, sells: 4 } },
        volume_usd: { h24: "100" },
        reserve_in_usd: null,
        pool_created_at: "2026-01-01T00:00:00Z",
      },
      relationships: {
        base_token: { data: { id: "polygon_pos_0x1" } },
        quote_token: { data: { id: "polygon_pos_0x2" } },
        dex: { data: { id: "d" } },
      },
    },
  ],
  included: [{ id: "polygon_pos_0x1", attributes: { address: "0x1", symbol: "AAA", name: "Aaa", image_url: "javascript:alert(1)" } }],
};

test("pools keep chain ids with underscores, and unsafe images are dropped", () => {
  const p = parsePools(raw)[0]!;
  assert.equal(p.network, "polygon_pos");
  assert.equal(p.base.image, null);
  assert.equal(p.quote.symbol, "USDC");
  assert.equal(p.liquidity, null);
  assert.deepEqual(parsePools({}), []);
});

test("candles come out oldest first with no repeats", () => {
  const c = parseCandles({ data: { attributes: { ohlcv_list: [[2, 1, 1, 1, 1, 5], [1, 1, 1, 1, 1, 5], [2, 1, 1, 1, 1, 5]] } } });
  assert.deepEqual(c.map((x) => x.time), [1, 2]);
});

test("a trade is priced by the traded token on both sides", () => {
  const t = (kind: string) =>
    parseTrades({ data: [{ id: "1", attributes: { kind, price_from_in_usd: "1", price_to_in_usd: "9", from_token_amount: "3", to_token_amount: "7" } }] })[0]!;
  assert.deepEqual([t("buy").price, t("buy").amount], [9, 7]);
  assert.deepEqual([t("sell").price, t("sell").amount], [1, 3]);
});

test("warning signs", () => {
  const now = Date.parse("2026-06-01T00:00:00Z");
  const zero = { m5: 0, h1: 0, h6: 0 };
  const ok: Pool = {
    ...parsePools(raw)[0]!,
    liquidity: 5e6,
    volume: { ...zero, h24: 1e6 },
    buys: { ...zero, h24: 500 },
    sells: { ...zero, h24: 400 },
  };
  const info = parseInfo(
    { data: [{ attributes: { address: "0x1", is_honeypot: false, mint_authority: "no", freeze_authority: "no", holders: { count: 9, distribution_percentage: { top_10: "20" } } } }] },
    "0x1",
  )!;
  assert.equal(worst(warningSigns(ok, info, now)), "good");
  assert.equal(worst(warningSigns({ ...ok, liquidity: 500 }, info, now)), "danger");
  assert.equal(worst(warningSigns({ ...ok, sells: { ...zero, h24: 2 } }, info, now)), "danger");
  assert.equal(worst(warningSigns(ok, { ...info, honeypot: true }, now)), "danger");
  assert.equal(worst(warningSigns(ok, { ...info, canMint: true }, now)), "care");
});
