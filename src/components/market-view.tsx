"use client";
import Link from "next/link";
import { useState } from "react";
import { isAddressEqual, parseUnits, type Address } from "viem";
import { useConnection } from "wagmi";
import { readContract } from "wagmi/actions";
import { marketAbi, tokenAbi } from "@/lib/abi";
import {
  assetOf,
  isPrice,
  MARKET,
  payout,
  questionOf,
  SCAN,
  stageOf,
  strikeText,
  TOKEN,
  tokens,
  when,
  type Market,
} from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";
import { Problem } from "./bits";
import { ClaimButton, SettleButtons } from "./market-actions";
import { Funds, Odds, statusOf, StepNote } from "./market-bits";
import { Skeleton } from "./skeleton";
import { useNow } from "./use-live";
import { useFeedPrice, useMarkets, useSteps, useWalletFunds } from "./use-market";
import { WalletButton } from "./wallet";

export function MarketView({ id, start }: { id: number; start: number }) {
  const device = useNow(start) / 1000;
  const { address } = useConnection();
  const { data, isError, refetch } = useMarkets();
  const now = device + (data?.skew ?? 0);
  const m = data?.markets.find((x) => x.id === id);
  const price = useFeedPrice(m && isPrice(m) ? m.feed : null).data?.price;

  if (!data) return isError ? <Problem status={0} retry={() => void refetch()} /> : <Skeleton />;
  if (!m) return <Problem status={404} retry={() => {}} />;

  const stage = stageOf(m, now);
  const isOwner = !!address && isAddressEqual(address, data.owner);
  const staked = m.stake && m.stake.yes + m.stake.no > 0n ? m.stake : null;

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-x-10 gap-y-8 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <div>
          <Link href="/predictions" className="inline-flex min-h-10 items-center text-sky hover:underline">All predictions</Link>
          <h1 className="text-[26px] font-bold leading-tight md:text-[32px]">{questionOf(m)}</h1>
          <p className="mt-2 text-mute">{statusOf(m, now)}</p>
        </div>
        <div className="text-lg"><Odds market={m} /></div>
      </div>
      <div className="space-y-3 lg:row-span-2">
        {stage === "open" && <BetPanel market={m} />}
        <Funds now={now} />
      </div>
      <div className="space-y-8">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-5 border-y border-line py-5 sm:grid-cols-3">
          <Fact name="Total pool">{tokens(m.yesPool + m.noPool)} tRIAL</Fact>
          <Fact name="On Yes">{tokens(m.yesPool)}</Fact>
          <Fact name="On No">{tokens(m.noPool)}</Fact>
          <Fact name="Betting closes">{when(m.closesAt)}</Fact>
          <Fact name="Result from">{when(m.resolvesAt)}</Fact>
          {isPrice(m) && <Fact name={`${assetOf(m) ?? "Asset"} price now`}>{price === undefined ? "–" : strikeText(price)}</Fact>}
        </dl>
        {staked && (
          <section>
            <h2 className="text-lg font-bold">Your bet</h2>
            <p className="mb-3 mt-1 text-mute">
              {[staked.yes > 0n && `${tokens(staked.yes)} tRIAL on Yes`, staked.no > 0n && `${tokens(staked.no)} tRIAL on No`].filter(Boolean).join(", ")}
              {stage === "done" && m.claimable === 0n && (staked.claimed ? ". Collected." : ". This one didn't win.")}
            </p>
            <ClaimButton market={m} />
          </section>
        )}
        {(stage === "ready" || stage === "expired") && (
          <section>
            <h2 className="mb-2 text-lg font-bold">{stage === "ready" ? "Settle" : "Refunds"}</h2>
            <SettleButtons market={m} now={now} isOwner={isOwner} />
          </section>
        )}
        <section className="max-w-[65ch] space-y-2 text-mute">
          <h2 className="text-lg font-bold text-ink">How it&apos;s decided</h2>
          {isPrice(m) ? (
            <p>Yes wins if Chainlink&apos;s {assetOf(m)} price was above {strikeText(m.strike)} at {when(m.resolvesAt)}. The contract checks the price itself, so nobody can choose it.</p>
          ) : (
            <p>The owner of this site enters the real result after the event. If it&apos;s cancelled or unclear, everyone is refunded.</p>
          )}
          <p>Winners share the whole pool, with no fees. If nobody picked the winning side, or it isn&apos;t settled within 3 days, everyone gets their bet back.</p>
          <p><a className="text-sky hover:underline" href={`${SCAN}/address/${MARKET}`} target="_blank" rel="noreferrer">See the contract on Basescan</a></p>
        </section>
      </div>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return <div><dt className="text-[13px] text-mute">{name}</dt><dd className="text-[15px] font-semibold">{children}</dd></div>;
}

const parse = (text: string) => {
  if (!/^\d{1,12}(\.\d{0,18})?$/.test(text)) return null;
  return parseUnits(text as `${number}`, 18);
};

function BetPanel({ market }: { market: Market }) {
  const { address, isConnected, chainId } = useConnection();
  const funds = useWalletFunds().data;
  const steps = useSteps();
  const [yes, setYes] = useState(true);
  const [text, setText] = useState("50");
  const amount = parse(text);
  const token = TOKEN as Address;
  const spender = MARKET as Address;

  const problem =
    text === "" ? "Enter an amount." :
    amount === null ? "Enter a number, like 50." :
    amount < parseUnits("1", 18) ? "The smallest bet is 1 tRIAL." :
    funds && amount > funds.balance ? (funds.balance === 0n ? "Claim your free test tokens first." : "You don't have that many test tokens.") :
    funds?.gas === 0n ? "You need test ETH for the network fee." : null;

  async function place() {
    const value = amount!;
    await steps.run(async () => {
      const allowed = await readContract(wagmi, { address: token, abi: tokenAbi, functionName: "allowance", args: [address!, spender], chainId: chain.id });
      const bet = { label: "Place your bet", address: spender, abi: marketAbi, functionName: "bet", args: [BigInt(market.id), yes, value] };
      // Approves this bet only, never an unlimited amount.
      return allowed >= value ? [bet] : [
        { label: `Allow ${tokens(value)} tRIAL`, address: token, abi: tokenAbi, functionName: "approve", args: [spender, value] },
        { ...bet, afterApproval: true },
      ];
    }, `Bet placed: ${tokens(value)} tRIAL on ${yes ? "Yes" : "No"}.`);
  }

  const side = (on: boolean, colour: string) =>
    `min-h-12 rounded-lg border font-bold ${on ? `${colour} border-transparent text-white` : "border-line text-ink hover:bg-raised"}`;

  return (
    <section aria-label="Place a bet" className="rounded-lg border border-line bg-panel p-4">
      <div role="group" aria-label="Your pick" className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={yes} disabled={!!steps.busy} onClick={() => setYes(true)} className={side(yes, "bg-[#13775b]")}>Yes</button>
        <button type="button" aria-pressed={!yes} disabled={!!steps.busy} onClick={() => setYes(false)} className={side(!yes, "bg-[#b92f38]")}>No</button>
      </div>
      <label htmlFor="amount" className="mb-1.5 mt-4 block text-[13px] text-mute">Amount in tRIAL</label>
      <input
        id="amount"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        disabled={!!steps.busy}
        aria-invalid={!!problem}
        aria-describedby="bet-note"
        onChange={(e) => { setText(e.target.value.replace(",", ".").trim()); steps.clear(); }}
        className="h-12 w-full rounded-lg border border-line bg-bg px-3.5 text-lg font-semibold"
      />
      <div className="mt-2 flex gap-2">
        {["10", "50", "100"].map((n) => (
          <button key={n} type="button" disabled={!!steps.busy} onClick={() => { setText(n); steps.clear(); }} className="min-h-10 flex-1 rounded-md bg-raised text-mute hover:text-ink">{n}</button>
        ))}
      </div>
      <dl className="my-4 flex justify-between">
        <dt className="text-mute">If {yes ? "Yes" : "No"} wins, you get about</dt>
        <dd className="font-bold">{amount ? `${tokens(payout(market, yes, amount))} tRIAL` : "–"}</dd>
      </dl>
      {!isConnected || chainId !== chain.id ? (
        <WalletButton wide />
      ) : (
        <button type="button" disabled={!!problem || !!steps.busy || !funds} onClick={place} className="min-h-12 w-full rounded-lg bg-brand font-semibold hover:bg-brand-up disabled:bg-raised disabled:text-mute">
          {steps.busy ? "Working…" : `Bet ${yes ? "Yes" : "No"}`}
        </button>
      )}
      <p id="bet-note" className="mt-3 text-[13px] text-mute">{isConnected && problem ? problem : "The payout changes as more people bet."}</p>
      <StepNote steps={steps} />
    </section>
  );
}
