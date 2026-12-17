import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEvents, parseSuggestions } from "../src/lib/events.ts";
import { findRound, payout, stageOf, yesChance } from "../src/lib/onchain.ts";

const NOW = Date.parse("2026-06-01T00:00:00Z");

test("payout matches the contract's sums", () => {
  const m = { yesPool: 100n, noPool: 300n };
  assert.equal(payout(m, true, 100n), 250n);
  assert.equal(payout({ yesPool: 0n, noPool: 0n }, true, 50n), 50n);
  assert.equal(payout(m, true, 0n), 0n);
  assert.equal(yesChance(m), 25);
  assert.equal(yesChance({ yesPool: 0n, noPool: 0n }), null);
});

test("stages follow the contract's limits exactly", () => {
  const m = { outcome: 0, closesAt: 100, resolvesAt: 200 };
  const end = 200 + 3 * 86_400;
  assert.deepEqual([99, 100, 199, 200, end, end + 1].map((t) => stageOf(m, t)), ["open", "waiting", "waiting", "ready", "ready", "expired"]);
  assert.equal(stageOf({ ...m, outcome: 2 }, 50), "done");
});

test("finds the one Chainlink round the contract accepts", async () => {
  const phase = 3n << 64n;
  for (let trial = 0; trial < 300; trial++) {
    const size = 1 + Math.floor(Math.random() * 400);
    const times: number[] = [];
    for (let i = 0, t = 1000; i < size; i++) times.push((t += 1 + Math.floor(Math.random() * 50)));
    const at = 990 + Math.floor(Math.random() * (times.at(-1)! - 970));
    const read = async (id: bigint | null) => {
      const n = id === null ? size : Number(id - phase);
      assert.ok(n >= 1 && n <= size, "asked for a round outside the phase");
      return { id: phase + BigInt(n), updatedAt: times[n - 1]! };
    };
    const i = times.findLastIndex((t) => t <= at);
    const expected = i === -1 || i === size - 1 ? null : phase + BigInt(i + 1);
    assert.equal(await findRound(read, at), expected);
  }
});

const market = (over: object) => ({ active: true, closed: false, outcomes: '["Yes", "No"]', outcomePrices: '["0.4", "0.6"]', groupItemTitle: "A", question: "A?", endDate: "2026-06-05T00:00:00Z", ...over });
const event = (over: object) => ({ id: "1", slug: "s", title: "T", endDate: "2026-06-05T00:00:00Z", icon: "http://bad", markets: [market({})], ...over });

test("events become cards, and broken or finished ones are skipped", () => {
  const game = market({ groupItemTitle: "", outcomes: '["Hawks", "Nuggets"]', outcomePrices: '["0.375", "0.625"]' });
  const [card] = parseEvents([event({ markets: [market({}), game] })], NOW);
  assert.deepEqual(card!.options.map((o) => `${o.name} ${Math.round(o.chance * 100)}`), ["Hawks 38", "Nuggets 62"]);
  assert.equal(card!.image, null);
  const many = ["0.1", "0.7", "0.2", "0.0"].map((p, i) => market({ groupItemTitle: `M${i}`, outcomePrices: `["${p}", "0"]` }));
  const [top] = parseEvents([event({ negRisk: true, markets: many })], NOW);
  assert.deepEqual([top!.options.map((o) => o.name).join(), top!.more], ["M1,M2,M0", 1]);
  assert.deepEqual(parseEvents([event({ endDate: "2026-01-01T00:00:00Z" }), event({ markets: [] }), event({ markets: [market({ outcomePrices: "oops" })] }), null, {}], NOW), []);
  assert.deepEqual(parseEvents({ error: 1 }, NOW), []);
});

test("question ideas are open, uncertain and end soon", () => {
  const ideas = (m: object) => parseSuggestions([event({ markets: [market(m)] })], NOW).length;
  assert.equal(ideas({}), 1);
  assert.equal(ideas({ outcomePrices: '["0.97", "0.03"]' }), 0);
  assert.equal(ideas({ endDate: "2027-06-05T00:00:00Z" }), 0);
  assert.equal(ideas({ closed: true }), 0);
});
