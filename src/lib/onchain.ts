import { BaseError, ContractFunctionRevertedError, formatUnits, getAddress, isAddress, parseAbi, type Address } from "viem";

const given = (v: string | undefined) => (v && isAddress(v) ? getAddress(v) : null);

/** The live contracts on Base Sepolia. The env values are only for testing against a local chain. */
export const TOKEN = given(process.env.NEXT_PUBLIC_TOKEN || "0xCC0ee112382F730Eec9959467Aa70C7eF628B75d");
export const MARKET = given(process.env.NEXT_PUBLIC_MARKET || "0x759BB9bE2Fa204A786eC29FFB5a96022eB84F577");
export const SCAN = "https://sepolia.basescan.org";
/** Shows the verified source code, which Basescan only does with an API key. */
export const CODE = "https://base-sepolia.blockscout.com/address";
export const FAUCET = "https://docs.base.org/get-started/get-funds";

export const FEEDS = [
  { asset: "ETH", address: getAddress("0x4aDC67696bA383F43DD60A9e78F2C97Fbbfc7cb1") },
  { asset: "BTC", address: getAddress("0x0FB99723Aee6f420beAD13e6bBB79b7E6F034298") },
] as const;
export const FEED_DECIMALS = 8;
export const feedAbi = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "function getRoundData(uint80 id) view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);

export const Outcome = { Open: 0, Yes: 1, No: 2, Refund: 3 } as const;
export const SETTLE_WINDOW = 3 * 86_400;

export type Market = {
  id: number;
  feed: Address;
  closesAt: number;
  resolvesAt: number;
  outcome: number;
  strike: bigint;
  yesPool: bigint;
  noPool: bigint;
  question: string;
  stake: { yes: bigint; no: bigint; claimed: boolean } | null;
  claimable: bigint;
};

// ---------- words ----------

export const tokens = (n: bigint) => Number(formatUnits(n, 18)).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const strikeText = (n: bigint) =>
  `$${Number(formatUnits(n, FEED_DECIMALS)).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
/** In the reader's own time zone. */
export const when = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const isPrice = (m: Pick<Market, "feed">) => BigInt(m.feed) !== 0n;
export const assetOf = (m: Pick<Market, "feed">) => FEEDS.find((f) => f.address === getAddress(m.feed))?.asset ?? null;
export function questionOf(m: Pick<Market, "feed" | "strike" | "resolvesAt" | "question">) {
  if (!isPrice(m)) return m.question;
  return `Will ${assetOf(m) ?? "the price"} be above ${strikeText(m.strike)} on ${when(m.resolvesAt)}?`;
}

export type Stage = "open" | "waiting" | "ready" | "expired" | "done";
export function stageOf(m: Pick<Market, "outcome" | "closesAt" | "resolvesAt">, now: number): Stage {
  if (m.outcome !== Outcome.Open) return "done";
  if (now < m.closesAt) return "open";
  if (now < m.resolvesAt) return "waiting";
  return now <= m.resolvesAt + SETTLE_WINDOW ? "ready" : "expired";
}

export function until(seconds: number, now: number) {
  const m = Math.max(1, Math.ceil((seconds - now) / 60));
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
}

// ---------- sums ----------

/** Share of the pool on Yes, as a whole percentage. Null when nobody has bet. */
export function yesChance(m: Pick<Market, "yesPool" | "noPool">): number | null {
  const total = m.yesPool + m.noPool;
  return total === 0n ? null : Number((m.yesPool * 1000n) / total) / 10;
}

/** What a new bet would pay if it won and nobody bet after it. Matches the contract's rounding. */
export function payout(m: Pick<Market, "yesPool" | "noPool">, yes: boolean, amount: bigint): bigint {
  const side = (yes ? m.yesPool : m.noPool) + amount;
  return side === 0n ? 0n : (amount * (m.yesPool + m.noPool + amount)) / side;
}

// ---------- settling ----------

export type ReadRound = (id: bigint | null) => Promise<{ id: bigint; updatedAt: number }>;

/**
 * Finds the Chainlink round that was current at `at`. Returns null while no later round exists,
 * because the contract needs the next one as proof. Steps back in growing jumps, then halves the gap.
 */
export async function findRound(read: ReadRound, at: number): Promise<bigint | null> {
  const latest = await read(null);
  if (latest.updatedAt <= at) return null;
  // Chainlink packs a phase number into the top bits. Rounds only count up within a phase.
  const first = ((latest.id >> 64n) << 64n) + 1n;
  let after = latest.id;
  let before = latest.id;
  for (let step = 1n; ; step *= 4n) {
    before = before - step < first ? first : before - step;
    const { updatedAt } = await read(before);
    if (updatedAt !== 0 && updatedAt <= at) break;
    if (before === first) return null;
    after = before;
  }
  while (after - before > 1n) {
    const mid = (after + before) / 2n;
    const { updatedAt } = await read(mid);
    if (updatedAt !== 0 && updatedAt <= at) before = mid;
    else after = mid;
  }
  return before;
}

// ---------- errors ----------

const REASONS: Record<string, string> = {
  BettingClosed: "Betting has closed on this one.",
  BetTooSmall: "The smallest bet is 1 tRIAL.",
  ERC20InsufficientBalance: "You don't have enough test tokens for that.",
  ClaimTooSoon: "You've already claimed today. Come back tomorrow for more.",
  NothingToClaim: "There's nothing to claim here.",
  AlreadySettled: "This one is already settled.",
  TooEarly: "It's too early to do that.",
  TooLate: "The time for settling has passed, so bets can be refunded.",
  WrongRound: "Chainlink's price isn't ready yet. Try again in a few minutes.",
  StalePrice: "Chainlink had no recent price at that moment, so this will be refunded after 3 days.",
  BadTimes: "Check the dates. Both must be in the future, and a price bet must close at least 1 hour before it settles.",
  BadStrike: "Enter a price above zero.",
  EmptyQuestion: "Write a question first.",
  OwnableUnauthorizedAccount: "Only the owner's wallet can do that.",
};

export class NotReadyError extends Error {}

export const revertName = (e: unknown) => {
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  return r instanceof ContractFunctionRevertedError ? (r.data?.errorName ?? null) : null;
};

export function errorText(e: unknown): string {
  if (e instanceof NotReadyError) return REASONS.WrongRound!;
  const name = revertName(e);
  if (name) return REASONS[name] ?? "The contract refused that.";
  const all = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/user rejected|user denied|UserRejected/i.test(all)) return "You cancelled it in your wallet.";
  if (/insufficient funds|exceeds the balance/i.test(all)) return "Your wallet needs a little test ETH to pay the network fee.";
  if (/already pending/i.test(all)) return "Your wallet has a request waiting. Open it to continue.";
  return "That didn't go through. Please try again.";
}
