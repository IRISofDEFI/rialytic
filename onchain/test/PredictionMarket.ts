import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { network } from "hardhat";
import { getAddress, parseEther, zeroAddress } from "viem";

const HOUR = 3600n;
const DAY = 24n * HOUR;
const Open = 0, Yes = 1, No = 2, Refund = 3;
const usd = (n: number) => BigInt(Math.round(n * 1e8));

const { viem, networkHelpers } = await network.create();
const { time } = networkHelpers;
const [owner, ann, ben, cat] = await viem.getWalletClients();

describe("PredictionMarket", () => {
  let token: Awaited<ReturnType<typeof deployToken>>;
  let market: Awaited<ReturnType<typeof deployMarket>>;
  let feed: Awaited<ReturnType<typeof deployFeed>>;
  let now: bigint;

  const deployToken = () => viem.deployContract("TestToken");
  const deployMarket = () => viem.deployContract("PredictionMarket", [token.address, owner.account.address]);
  const deployFeed = () => viem.deployContract("MockFeed");
  const fails = (call: Promise<unknown>, error: string) => viem.assertions.revertWithCustomError(call as never, market as never, error as never);

  const bet = (who: typeof ann, id: bigint, yes: boolean, amount: string) =>
    market.write.bet([id, yes, parseEther(amount)], { account: who.account });
  const claim = (who: typeof ann, id: bigint) => market.write.claim([id], { account: who.account });
  const owed = async (who: typeof ann, id: bigint) => (await market.read.getStake([id, who.account.address]))[1];
  const outcome = async (id: bigint) => (await market.read.getMarket([id])).outcome;

  beforeEach(async () => {
    token = await deployToken();
    market = await deployMarket();
    feed = await deployFeed();
    for (const who of [ann, ben, cat]) {
      await token.write.claim({ account: who.account });
      await token.write.approve([market.address, parseEther("1000000")], { account: who.account });
    }
    now = BigInt(await time.latest());
    await feed.write.push([usd(3900), now]);
  });

  describe("test token", () => {
    it("gives 1,000 once a day", async () => {
      assert.equal(await token.read.balanceOf([ann.account.address]), parseEther("1000"));
      await viem.assertions.revertWithCustomError(token.write.claim({ account: ann.account }), token, "ClaimTooSoon");
      await time.increase(DAY);
      await token.write.claim({ account: ann.account });
      assert.equal(await token.read.balanceOf([ann.account.address]), parseEther("2000"));
    });
  });

  describe("event markets", () => {
    let closes: bigint;
    let resolves: bigint;
    beforeEach(async () => {
      closes = now + DAY;
      resolves = now + 2n * DAY;
      await market.write.createEventMarket(["Will it rain?", Number(closes), Number(resolves)]);
    });

    it("splits the pool between winners in proportion to their bets", async () => {
      await bet(ann, 0n, true, "100");
      await bet(ben, 0n, true, "300");
      await bet(cat, 0n, false, "200");
      await time.increaseTo(resolves);
      await market.write.settleEvent([0n, Yes]);
      assert.equal(await owed(ann, 0n), parseEther("150"));
      assert.equal(await owed(ben, 0n), parseEther("450"));
      await claim(ann, 0n);
      await claim(ben, 0n);
      assert.equal(await token.read.balanceOf([ann.account.address]), parseEther("1050"));
      assert.equal(await token.read.balanceOf([market.address]), 0n);
      await fails(claim(cat, 0n), "NothingToClaim");
      await fails(claim(ann, 0n), "NothingToClaim"); // no second claim
    });

    it("counts bets on both sides separately", async () => {
      await bet(ann, 0n, true, "10");
      await bet(ann, 0n, false, "30");
      await time.increaseTo(resolves);
      await market.write.settleEvent([0n, No]);
      assert.equal(await owed(ann, 0n), parseEther("40"));
    });

    it("stops bets at closing time, and refuses tiny bets", async () => {
      await fails(bet(ann, 0n, true, "0.5"), "BetTooSmall");
      await time.increaseTo(closes);
      await fails(bet(ann, 0n, true, "10"), "BettingClosed");
    });

    it("refunds everyone when nobody backed the winner", async () => {
      await bet(ann, 0n, true, "70");
      await time.increaseTo(resolves);
      await market.write.settleEvent([0n, No]);
      assert.equal(await outcome(0n), Refund);
      await claim(ann, 0n);
      assert.equal(await token.read.balanceOf([ann.account.address]), parseEther("1000"));
    });

    it("refunds both sides when the event is called off", async () => {
      await bet(ann, 0n, true, "10");
      await bet(ann, 0n, false, "5");
      await time.increaseTo(resolves);
      await market.write.settleEvent([0n, Refund]);
      assert.equal(await owed(ann, 0n), parseEther("15"));
    });

    it("lets only the owner settle, once, and not early", async () => {
      await bet(ann, 0n, true, "10");
      await fails(market.write.settleEvent([0n, Yes]), "TooEarly");
      await fails(claim(ann, 0n), "NotSettled");
      await time.increaseTo(resolves);
      await fails(market.write.settleEvent([0n, Yes], { account: ann.account }), "OwnableUnauthorizedAccount");
      await fails(market.write.settleEvent([0n, Open]), "BadOutcome");
      await fails(market.write.settlePrice([0n, 1n]), "NotPriceMarket");
      await market.write.settleEvent([0n, Yes]);
      await fails(market.write.settleEvent([0n, No]), "AlreadySettled");
      await fails(market.write.refundUnsettled([0n]), "AlreadySettled");
    });

    it("lets anyone refund a market the owner abandoned", async () => {
      await bet(ann, 0n, true, "10");
      await bet(ben, 0n, false, "20");
      await time.increaseTo(resolves + 3n * DAY - 10n);
      await fails(market.write.refundUnsettled([0n], { account: cat.account }), "TooEarly");
      await time.increaseTo(resolves + 3n * DAY + 1n);
      await fails(market.write.settleEvent([0n, Yes]), "TooLate");
      await market.write.refundUnsettled([0n], { account: cat.account });
      assert.equal(await owed(ben, 0n), parseEther("20"));
    });
  });

  describe("price markets", () => {
    let resolves: bigint;
    beforeEach(async () => {
      resolves = now + DAY;
      await market.write.createPriceMarket([feed.address, usd(4000), Number(resolves - HOUR), Number(resolves)]);
      await bet(ann, 0n, true, "100");
      await bet(ben, 0n, false, "100");
    });

    it("lets anyone settle with the price at the deciding moment", async () => {
      await feed.write.push([usd(4100), resolves - 60n]); // round 2: the right one
      await feed.write.push([usd(3500), resolves + 60n]); // round 3: too late
      await feed.write.push([usd(3400), resolves + 90n]);
      await time.increaseTo(resolves + 120n);
      await fails(market.write.settlePrice([0n, 3n], { account: ben.account }), "WrongRound");
      await fails(market.write.settlePrice([0n, 1n], { account: ben.account }), "WrongRound");
      await market.write.settlePrice([0n, 2n], { account: cat.account });
      assert.equal(await outcome(0n), Yes);
      assert.equal(await owed(ann, 0n), parseEther("200"));
      assert.equal(await owed(ben, 0n), 0n);
    });

    it("accepts a round at the exact second, and 'above' does not include equal", async () => {
      await feed.write.push([usd(4000), resolves]);
      await feed.write.push([usd(4200), resolves + 1n]);
      await time.increaseTo(resolves + 5n);
      await market.write.settlePrice([0n, 2n]);
      assert.equal(await outcome(0n), No);
    });

    it("waits for the next round, which proves the price was final", async () => {
      await feed.write.push([usd(4100), resolves - 60n]);
      await time.increaseTo(resolves + 5n);
      await fails(market.write.settlePrice([0n, 2n]), "WrongRound");
      await fails(market.write.settlePrice([0n, 9n]), "WrongRound"); // a round that isn't there
      assert.equal(await outcome(0n), Open);
    });

    it("refuses an old price, then refunds", async () => {
      await feed.write.push([usd(4100), resolves - 2n * HOUR - 1n]);
      await feed.write.push([usd(4100), resolves + 1n]);
      await time.increaseTo(resolves + 5n);
      await fails(market.write.settlePrice([0n, 2n]), "StalePrice");
      await time.increaseTo(resolves + 3n * DAY + 1n);
      await market.write.refundUnsettled([0n]);
      assert.equal(await owed(ann, 0n), parseEther("100"));
    });

    it("cannot be settled early or by the owner's word", async () => {
      await fails(market.write.settlePrice([0n, 1n]), "TooEarly");
      await time.increaseTo(resolves);
      await fails(market.write.settleEvent([0n, Yes]), "NotEventMarket");
    });
  });

  describe("creating markets", () => {
    const at = (n: bigint) => Number(now + n);
    it("is for the owner only", async () => {
      await fails(market.write.createEventMarket(["Q", at(HOUR), at(DAY)], { account: ann.account }), "OwnableUnauthorizedAccount");
      await fails(market.write.createPriceMarket([feed.address, 1n, at(HOUR), at(DAY)], { account: ann.account }), "OwnableUnauthorizedAccount");
    });

    it("refuses bad settings", async () => {
      await fails(market.write.createEventMarket(["", at(HOUR), at(DAY)]), "EmptyQuestion");
      await fails(market.write.createEventMarket(["Q", at(-1n), at(DAY)]), "BadTimes");
      await fails(market.write.createEventMarket(["Q", at(DAY), at(HOUR)]), "BadTimes");
      await fails(market.write.createPriceMarket([feed.address, usd(1), at(DAY), at(DAY)]), "BadTimes");
      await fails(market.write.createPriceMarket([feed.address, 0n, at(HOUR), at(DAY)]), "BadStrike");
      await fails(market.write.createPriceMarket([zeroAddress, usd(1), at(HOUR), at(DAY)]), "BadFeed");
    });

    it("lists markets in pages", async () => {
      for (const q of ["A", "B", "C"]) await market.write.createEventMarket([q, at(HOUR), at(DAY)]);
      assert.equal(await market.read.marketCount(), 3n);
      assert.deepEqual((await market.read.getMarkets([1n, 10n])).map((m) => m.question), ["B", "C"]);
      assert.deepEqual(await market.read.getMarkets([9n, 10n]), []);
      await fails(market.read.getMarket([3n]), "NoSuchMarket");
      await fails(bet(ann, 3n, true, "10"), "NoSuchMarket");
    });
  });

  it("hands over ownership in two steps and never drops it", async () => {
    await fails(market.read.renounceOwnership(), "CannotRenounce");
    await market.write.transferOwnership([ann.account.address]);
    assert.equal(await market.read.owner(), getAddress(owner.account.address));
    await market.write.acceptOwnership({ account: ann.account });
    assert.equal(await market.read.owner(), getAddress(ann.account.address));
  });
});
