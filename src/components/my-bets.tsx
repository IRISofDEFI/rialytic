"use client";
import Link from "next/link";
import { useConnection } from "wagmi";
import { Outcome, questionOf, stageOf, tokens, type Market } from "@/lib/onchain";
import { Problem } from "./bits";
import { ClaimButton } from "./market-actions";
import { statusOf } from "./market-bits";
import { useNow } from "./use-live";
import { useMarkets } from "./use-market";
import { WalletButton } from "./wallet";

function result(m: Market, now: number) {
  const s = m.stake!;
  if (stageOf(m, now) !== "done") return statusOf(m, now);
  if (m.outcome === Outcome.Refund) return s.claimed ? "Refund collected" : "Refund ready";
  const won = m.outcome === Outcome.Yes ? s.yes > 0n : s.no > 0n;
  return won ? (s.claimed ? "Won and collected" : "You won") : "Lost";
}

export function MyBets({ start }: { start: number }) {
  const device = useNow(start) / 1000;
  const { isConnected } = useConnection();
  const { data, isError, refetch } = useMarkets();
  const now = device + (data?.skew ?? 0);
  const mine = data?.markets.filter((m) => m.stake && m.stake.yes + m.stake.no > 0n).sort((a, b) => Number(b.claimable > 0n) - Number(a.claimable > 0n) || b.id - a.id);
  // While the wallet reconnects, the list may still be the one without any bets in it.
  const loading = isConnected && (!data || data.markets.some((m) => !m.stake));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <h1 className="text-2xl font-bold">My bets</h1>
      {!isConnected ? (
        <div className="mt-4 max-w-xs"><p className="mb-4 text-mute">Connect your wallet to see your bets.</p><WalletButton wide /></div>
      ) : isError && !data ? (
        <Problem status={0} retry={() => void refetch()} />
      ) : loading ? (
        <div aria-busy="true" className="mt-5 space-y-3"><span className="sr-only">Loading bets</span><div className="shimmer h-20" /><div className="shimmer h-20" /></div>
      ) : !mine?.length ? (
        <div className="mt-2">
          <p className="text-mute">You haven&apos;t placed any bets yet.</p>
          <Link href="/predictions" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up">See open questions</Link>
        </div>
      ) : (
        <ul className="mt-4">
          {mine.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-4">
              <div className="min-w-0 flex-1 basis-64">
                <Link href={`/predictions/${m.id}`} className="text-base font-semibold hover:text-sky">{questionOf(m)}</Link>
                <p className="mt-0.5 text-mute">
                  {[m.stake!.yes > 0n && `${tokens(m.stake!.yes)} on Yes`, m.stake!.no > 0n && `${tokens(m.stake!.no)} on No`].filter(Boolean).join(", ")}. {result(m, now)}.
                </p>
              </div>
              <ClaimButton market={m} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
