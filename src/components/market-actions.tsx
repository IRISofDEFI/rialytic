"use client";
import { readContract } from "wagmi/actions";
import { useConnection } from "wagmi";
import { marketAbi } from "@/lib/abi";
import { feedAbi, findRound, isPrice, MARKET, NotReadyError, Outcome, stageOf, tokens, type Market } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";
import { StepNote } from "./market-bits";
import { useSteps } from "./use-market";
import { WalletButton } from "./wallet";

const button = "min-h-11 rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up disabled:opacity-60";

export function ClaimButton({ market }: { market: Market }) {
  const steps = useSteps();
  const { chainId } = useConnection();
  if (market.claimable === 0n) return <StepNote steps={steps} />;
  if (chainId !== chain.id) return <WalletButton />;
  return (
    <div>
      <button
        type="button"
        disabled={!!steps.busy}
        className={button}
        onClick={() => steps.run(() => [{ label: "Collect", address: MARKET!, abi: marketAbi, functionName: "claim", args: [BigInt(market.id)] }], "Collected. It's in your wallet.")}
      >
        Collect {tokens(market.claimable)} tRIAL
      </button>
      <StepNote steps={steps} />
    </div>
  );
}

/** The buttons that finish a market. Price results and late refunds are open to anyone. */
export function SettleButtons({ market, now, isOwner }: { market: Market; now: number; isOwner: boolean }) {
  const steps = useSteps();
  const { isConnected, chainId } = useConnection();
  const stage = stageOf(market, now);
  const id = BigInt(market.id);
  const call = (label: string, functionName: string, args: readonly unknown[]) => ({ label, address: MARKET!, abi: marketAbi, functionName, args });
  const price = isPrice(market);

  if (stage !== "ready" && stage !== "expired") return <StepNote steps={steps} />;
  if (stage === "ready" && !price && !isOwner) return <p className="text-mute">The result will be added soon. If it isn&apos;t settled within 3 days, everyone gets their bet back.</p>;
  if (!isConnected || chainId !== chain.id) {
    return <div className="max-w-xs"><p className="mb-3 text-mute">{stage === "ready" ? "Anyone can settle this with the Chainlink price." : "Nobody settled this in time, so anyone can start the refunds."}</p><WalletButton wide /></div>;
  }

  async function settlePrice() {
    const round = await findRound(async (n) => {
      const on = { address: market.feed, abi: feedAbi, chainId: chain.id } as const;
      const r = n === null
        ? await readContract(wagmi, { ...on, functionName: "latestRoundData" })
        : await readContract(wagmi, { ...on, functionName: "getRoundData", args: [n] });
      return { id: r[0], updatedAt: Number(r[3]) };
    }, market.resolvesAt);
    if (round === null) throw new NotReadyError();
    return [call("Settle", "settlePrice", [id, round])];
  }

  return (
    <div>
      {stage === "expired" ? (
        <button type="button" disabled={!!steps.busy} className={button} onClick={() => steps.run(() => [call("Start refunds", "refundUnsettled", [id])], "Done. Everyone can collect their bet.")}>Start refunds</button>
      ) : price ? (
        <button type="button" disabled={!!steps.busy} className={button} onClick={() => steps.run(settlePrice, "Settled with the Chainlink price.")}>Settle with Chainlink</button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {([["Yes", Outcome.Yes], ["No", Outcome.No], ["Refund", Outcome.Refund]] as const).map(([name, value]) => (
            <button key={name} type="button" disabled={!!steps.busy} className={button} onClick={() => confirm(`Set the result to ${name}? This can't be changed.`) && steps.run(() => [call(`Set ${name}`, "settleEvent", [id, value])], `Result saved: ${name}.`)}>{name}</button>
          ))}
        </div>
      )}
      <StepNote steps={steps} />
    </div>
  );
}
