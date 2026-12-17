"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { load, LoadError } from "@/lib/load";
import { isAddress, isNetwork, parsePools, paths, type Pool } from "@/lib/market";
import { Problem } from "./bits";
import { TokenTable } from "./token-table";
import { useWatchlist } from "./watch";

/** One request per chain, and up to 30 pairs in each. */
async function loadAll(ids: string[], signal: AbortSignal): Promise<Pool[]> {
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const [network = "", address = ""] = id.split("/");
    if (isNetwork(network) && isAddress(address)) groups.set(network, [...(groups.get(network) ?? []), address]);
  }
  const jobs = [...groups].flatMap(([network, list]) =>
    Array.from({ length: Math.ceil(list.length / 30) }, (_, i) =>
      load(paths.many(network, list.slice(i * 30, i * 30 + 30)), signal),
    ),
  );
  const done = await Promise.allSettled(jobs);
  const bad = done.find((d) => d.status === "rejected");
  if (bad && done.every((d) => d.status === "rejected")) throw bad.reason;
  return done.flatMap((d) => (d.status === "fulfilled" ? parsePools(d.value) : []));
}

export function Watchlist() {
  const ids = useWatchlist();
  const [pools, setPools] = useState<Record<string, Pool>>({});
  const [failed, setFailed] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const key = ids?.join(" ") ?? "";

  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    const run = async () => {
      if (document.hidden) return;
      try {
        const next = await loadAll(key.split(" "), stop.signal);
        if (stop.signal.aborted) return;
        setPools((old) => ({ ...old, ...Object.fromEntries(next.map((p) => [`${p.network}/${p.address}`, p])) }));
        setNow(Date.now());
        setFailed(null);
      } catch (e) {
        if (!stop.signal.aborted) setFailed(e instanceof LoadError ? e.status : 0);
      }
    };
    void run();
    const timer = setInterval(run, 60_000);
    return () => {
      stop.abort();
      clearInterval(timer);
    };
  }, [key, attempt]);

  const rows = ids?.map((id) => pools[id]).filter((p): p is Pool => !!p) ?? [];
  return (
    <>
      <div className="border-b border-line px-4 py-3 md:px-6">
        <h1 className="text-xl font-bold">Watchlist</h1>
        <p className="text-mute">Saved on this device only.</p>
      </div>
      {ids?.length === 0 ? (
        <div className="m-auto px-6 py-16 text-center">
          <p className="text-base font-semibold">You aren&apos;t watching any tokens yet</p>
          <p className="mt-1 text-mute">Tap the star beside a token to keep it here.</p>
          <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up">
            See trending tokens
          </Link>
        </div>
      ) : failed !== null && !rows.length ? (
        <Problem status={failed} retry={() => setAttempt((n) => n + 1)} />
      ) : (
        <TokenTable pools={rows.length ? rows : null} now={now} caption="Tokens you are watching" />
      )}
    </>
  );
}
