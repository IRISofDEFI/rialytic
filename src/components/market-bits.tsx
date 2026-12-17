"use client";
import Link from "next/link";
import { useConnection } from "wagmi";
import { tokenAbi } from "@/lib/abi";
import { FAUCET, Outcome, questionOf, SCAN, stageOf, tokens, TOKEN, until, yesChance, type Market } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";
import { useSteps, useWalletFunds } from "./use-market";

export function StepNote({ steps }: { steps: Pick<ReturnType<typeof useSteps>, "busy" | "error" | "done" | "hash"> }) {
  const text = steps.busy ?? steps.error ?? steps.done;
  return (
    <p role="status" className={text ? `mt-3 ${steps.error ? "text-down" : steps.done ? "text-up" : "text-mute"}` : "sr-only"}>
      {text}
      {steps.hash && text && (
        <> <a className="whitespace-nowrap text-sky hover:underline" href={`${SCAN}/tx/${steps.hash}`} target="_blank" rel="noreferrer">See it on Basescan</a></>
      )}
    </p>
  );
}

export function Bar({ chance }: { chance: number | null }) {
  return (
    <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      {chance === null ? <i className="flex-1 bg-raised" /> : (
        <>
          {chance > 0 && <i className="bg-up" style={{ flex: chance }} />}
          {chance < 100 && <i className="bg-down-fill" style={{ flex: 100 - chance }} />}
        </>
      )}
    </div>
  );
}

export function Odds({ market }: { market: Market }) {
  const yes = yesChance(market);
  const shown = yes === null ? null : Math.round(yes);
  return (
    <div>
      <p className="mb-2 flex justify-between font-bold">
        {shown === null ? <span className="font-medium text-mute">No bets yet</span> : <><span className="text-up">Yes {shown}%</span><span className="text-down">No {100 - shown}%</span></>}
      </p>
      <Bar chance={yes} />
    </div>
  );
}

export function statusOf(m: Market, now: number): string {
  if (m.outcome === Outcome.Yes) return "Result: Yes";
  if (m.outcome === Outcome.No) return "Result: No";
  if (m.outcome === Outcome.Refund) return "Refunded";
  const stage = stageOf(m, now);
  if (stage === "open") return `Closes in ${until(m.closesAt, now)}`;
  if (stage === "waiting") return `Betting closed, result in ${until(m.resolvesAt, now)}`;
  return stage === "ready" ? "Waiting for the result" : "Refund available";
}

export function MarketCard({ market, now }: { market: Market; now: number }) {
  return (
    <li className="relative flex flex-col gap-4 rounded-lg border border-line bg-panel p-4 hover:border-slate">
      <Link href={`/predictions/${market.id}`} className="text-base font-semibold leading-snug after:absolute after:inset-0">{questionOf(market)}</Link>
      <div className="mt-auto space-y-3">
        <Odds market={market} />
        <p className="flex justify-between gap-3 text-[13px] text-mute">
          <span>{statusOf(market, now)}</span>
          <span>{tokens(market.yesPool + market.noPool)} tRIAL</span>
        </p>
      </div>
    </li>
  );
}

/** Balance and the free daily claim. Shows nothing until a wallet is connected. */
export function Funds({ now }: { now: number }) {
  const { isConnected, chainId } = useConnection();
  const { data } = useWalletFunds();
  const steps = useSteps();
  if (!isConnected || chainId !== chain.id || !data || !TOKEN) return null;
  const token = TOKEN;
  const ready = data.nextClaim <= now;
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p><span className="block text-[13px] text-mute">Your test tokens</span><span className="text-lg font-bold">{tokens(data.balance)} tRIAL</span></p>
        <button
          type="button"
          disabled={!ready || !!steps.busy || data.gas === 0n}
          onClick={() => steps.run(() => [{ label: "Claim test tokens", address: token, abi: tokenAbi, functionName: "claim" }], "1,000 tRIAL added.")}
          className="min-h-11 rounded-lg bg-brand px-4 font-semibold hover:bg-brand-up disabled:bg-raised disabled:text-mute"
        >
          {ready ? "Claim 1,000 free" : `Claim again in ${until(data.nextClaim, now)}`}
        </button>
      </div>
      {data.gas === 0n && (
        <p className="mt-3 text-mute">
          You need a little test ETH for network fees. It&apos;s free from a <a className="text-sky hover:underline" href={FAUCET} target="_blank" rel="noreferrer">Base Sepolia faucet</a>.
        </p>
      )}
      <StepNote steps={steps} />
    </div>
  );
}
