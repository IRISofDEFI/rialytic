"use client";
import Link from "next/link";
import { isAddressEqual } from "viem";
import { useConnection } from "wagmi";
import { stageOf } from "@/lib/onchain";
import { Problem } from "./bits";
import { Funds, MarketCard } from "./market-bits";
import { useNow } from "./use-live";
import { useMarkets } from "./use-market";

export function MarketList({ start }: { start: number }) {
  const device = useNow(start) / 1000;
  const { address } = useConnection();
  const { data, isError, refetch } = useMarkets();
  const now = device + (data?.skew ?? 0);
  const isOwner = !!data && !!address && isAddressEqual(address, data.owner);
  const markets = data?.markets ?? [];
  const open = markets.filter((m) => stageOf(m, now) === "open").sort((a, b) => a.closesAt - b.closesAt);
  const rest = markets.filter((m) => stageOf(m, now) !== "open").sort((a, b) => b.resolvesAt - a.resolvesAt).slice(0, 6);
  const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";

  return (
    <section className="border-b border-line px-4 py-6 md:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Bet with test tokens</h1>
          <p className="mt-1 max-w-[60ch] text-mute">Pick Yes or No, and winners share the pool. The tokens are free and have no value.</p>
        </div>
        {isOwner && <Link href="/predictions/manage" className="flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold hover:bg-panel">Manage questions</Link>}
      </div>
      <div className="mb-3 max-w-md empty:hidden"><Funds now={now} /></div>
      {!data ? (
        isError ? <Problem status={0} retry={() => void refetch()} /> : (
          <div aria-busy="true" className={grid}><span className="sr-only">Loading questions</span>{[1, 2, 3].map((i) => <div key={i} className="shimmer h-40" />)}</div>
        )
      ) : open.length ? (
        <ul className={grid}>{open.map((m) => <MarketCard key={m.id} market={m} now={now} />)}</ul>
      ) : (
        <p className="py-6 text-mute">No questions are open right now. New ones are added often.</p>
      )}
      {rest.length > 0 && (
        <>
          <h2 className="mb-3 mt-7 text-[15px] font-bold">Closed</h2>
          <ul className={grid}>{rest.map((m) => <MarketCard key={m.id} market={m} now={now} />)}</ul>
        </>
      )}
    </section>
  );
}
