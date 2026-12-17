"use client";
import Link, { useLinkStatus } from "next/link";
import { useState } from "react";
import { CHAINS, chainName } from "@/lib/chains";
import { load } from "@/lib/load";
import { parsePools, paths, type Pool, type View } from "@/lib/market";
import { Problem } from "./bits";
import { TokenTable } from "./token-table";
import { useLive, useNow } from "./use-live";

const NAMES: Record<View, string> = { trending: "Trending", new: "New", top: "Top volume" };

const link = (view: View, chain: string | null) => {
  const q = new URLSearchParams();
  if (view !== "trending") q.set("view", view);
  if (chain) q.set("chain", chain);
  return q.size ? `/?${q}` : "/";
};

/** Dims a tab while its list is on the way. */
function Tab({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse text-sky" : undefined}>{children}</span>;
}

type Props = { view: View; chain: string | null; initial: Pool[] | null; start: number };

export function TokenList({ view, chain, initial, start }: Props) {
  const now = useNow(start);
  const { data, failed, retry } = useLive(paths.list(view, chain), parsePools, 60_000, initial);
  const [more, setMore] = useState<Pool[]>([]);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<"idle" | "busy" | "failed" | "end">("idle");
  const [safe, setSafe] = useState(false);

  const all = data && [...data, ...more.filter((m) => !data.some((d) => d.id === m.id))];
  const pools = all && safe ? all.filter((p) => (p.liquidity ?? 0) >= 50_000) : all;
  const pill = (on: boolean) =>
    `flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-md px-3.5 ${on ? "bg-navy text-white" : "text-mute hover:bg-panel hover:text-ink"}`;

  async function showMore() {
    setState("busy");
    try {
      const next = parsePools(await load(paths.list(view, chain, page + 1)));
      setMore((m) => [...m, ...next.filter((n) => !m.some((x) => x.id === n.id))]);
      setPage(page + 1);
      setState(next.length === 0 || page + 1 >= 10 ? "end" : "idle");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line px-3 py-2 md:px-5">
        <h1 className="sr-only">{NAMES[view]} tokens{chain ? ` on ${chainName(chain)}` : ""}</h1>
        <nav aria-label="Lists" className="flex gap-1">
          {(Object.keys(NAMES) as View[]).map((v) => (
            <Link key={v} href={link(v, v === "top" ? (chain ?? "eth") : chain)} prefetch={false} aria-current={v === view ? "page" : undefined} className={`${pill(v === view)} font-semibold`}>
              <Tab>{NAMES[v]}</Tab>
            </Link>
          ))}
        </nav>
        <nav aria-label="Chains" className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]">
          {view !== "top" && (
            <Link href={link(view, null)} prefetch={false} aria-current={!chain ? "page" : undefined} className={pill(!chain)}><Tab>All chains</Tab></Link>
          )}
          {CHAINS.map((c) => (
            <Link key={c.id} href={link(view, c.id)} prefetch={false} aria-current={c.id === chain ? "page" : undefined} className={pill(c.id === chain)}><Tab>{c.name}</Tab></Link>
          ))}
        </nav>
        <label className="ml-1 flex min-h-10 cursor-pointer items-center gap-2 text-mute md:ml-auto">
          <input id="safe" type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} className="size-4 accent-sky" />
          Over $50K liquidity only
        </label>
      </div>
      {failed !== null && data && <p role="status" className="bg-panel px-6 py-2 text-mute">Prices may be a little behind. Trying again.</p>}
      {failed !== null && !data ? (
        <Problem status={failed} retry={retry} />
      ) : (
        <TokenTable pools={pools} now={now} caption={`${NAMES[view]} tokens`} />
      )}
      {pools?.length === 0 && (
        <p className="px-6 py-14 text-center text-mute">{safe ? "No pairs in this list have over $50K liquidity." : "Nothing here right now."}</p>
      )}
      {data && state !== "end" && (
        <div className="p-5 text-center">
          <button type="button" disabled={state === "busy"} onClick={showMore} className="min-h-11 rounded-lg bg-brand px-6 font-semibold hover:bg-brand-up disabled:opacity-60">
            {state === "busy" ? "Loading…" : "Show more"}
          </button>
          {state === "failed" && <p role="status" className="mt-2 text-mute">The free data source is busy. Try again in a moment.</p>}
        </div>
      )}
    </>
  );
}
