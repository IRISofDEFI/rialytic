import type { Pool, TokenInfo } from "./market.ts";
import { usd } from "./format.ts";

export type Level = "good" | "care" | "danger" | "unknown";
export type Sign = { id: string; level: Level; title: string; detail: string };

/** Plain rules over public data. They point out things to check and are not a verdict. */
export function warningSigns(p: Pool, info: TokenInfo | null, now: number): Sign[] {
  const out: Sign[] = [];
  const add = (id: string, level: Level, title: string, detail: string) => out.push({ id, level, title, detail });

  const liq = p.liquidity;
  if (liq === null) add("liquidity", "unknown", "Liquidity unknown", "The data source has no figure for this pool.");
  else if (liq < 10_000) add("liquidity", "danger", "Very low liquidity", `Only ${usd(liq)} in the pool. Even a small sale can crash the price.`);
  else if (liq < 100_000) add("liquidity", "care", "Low liquidity", `${usd(liq)} in the pool. Larger trades will move the price.`);
  else add("liquidity", "good", "Good liquidity", `${usd(liq)} in the pool.`);

  const days = p.createdAt ? (now - Date.parse(p.createdAt)) / 86_400_000 : null;
  if (days === null || !Number.isFinite(days)) add("age", "unknown", "Age unknown", "No creation date for this pool.");
  else if (days < 1) add("age", "danger", "Created today", "Most scam tokens show themselves in the first days.");
  else if (days < 14) add("age", "care", "New pool", `${Math.floor(days)} ${Math.floor(days) === 1 ? "day" : "days"} old, so there is little history.`);
  else add("age", "good", "Has some history", `The pool is ${Math.floor(days).toLocaleString("en-US")} days old.`);

  const { h24: buys } = p.buys;
  const { h24: sells } = p.sells;
  if (info?.honeypot === true) add("selling", "danger", "Selling may be blocked", "A contract check marked this token as a honeypot.");
  else if (buys >= 30 && sells / buys < 0.05) add("selling", "danger", "Almost nobody is selling", `${buys} buys and ${sells} sells in 24 hours. Holders may not be able to sell.`);
  else if (buys + sells === 0) add("selling", "care", "No trades in 24 hours", "The price shown may be out of date.");
  else add("selling", "good", "People are buying and selling", `${buys.toLocaleString("en-US")} buys and ${sells.toLocaleString("en-US")} sells in 24 hours.`);

  if (liq && p.volume.h24 / liq > 30) add("volume", "care", "Unusually high volume", `Volume is ${Math.round(p.volume.h24 / liq)} times the liquidity, which can mean fake trading.`);

  if (info?.top10 == null) add("holders", "unknown", "Holders unknown", "No holder data for this token yet.");
  else if (info.top10 > 70) add("holders", "danger", "Held by a few wallets", `The top 10 wallets hold ${info.top10.toFixed(0)}% of the supply.`);
  else if (info.top10 > 45) add("holders", "care", "Fairly concentrated", `The top 10 wallets hold ${info.top10.toFixed(0)}% of the supply.`);
  else add("holders", "good", "Spread across wallets", `The top 10 wallets hold ${info.top10.toFixed(0)}% of the supply.`);

  if (info?.canMint) add("mint", "care", "More can be created", "Someone can still mint new tokens, which lowers the value of existing ones.");
  if (info?.canFreeze) add("freeze", "care", "Wallets can be frozen", "Someone can stop holders from moving this token.");
  return out;
}

export function worst(signs: Sign[]): Level {
  return (["danger", "care", "good"] as const).find((l) => signs.some((s) => s.level === l)) ?? "unknown";
}
