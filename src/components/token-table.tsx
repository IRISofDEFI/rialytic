"use client";
import Link from "next/link";
import { useState } from "react";
import { chainName } from "@/lib/chains";
import { age, price, short, usd } from "@/lib/format";
import type { Pool } from "@/lib/market";
import { Avatar, Change } from "./bits";
import { Star } from "./watch";

type Col = {
  key: string;
  label: string;
  hide?: string;
  value: (p: Pool) => number | null;
  cell: (p: Pool, now: number) => React.ReactNode;
};

const COLS: Col[] = [
  { key: "price", label: "Price", value: (p) => p.price, cell: (p) => <>{price(p.price)}<span className="block md:hidden"><Change value={p.change.h24} /></span></> },
  { key: "age", label: "Age", hide: "hidden lg:table-cell", value: (p) => (p.createdAt ? -Date.parse(p.createdAt) : null), cell: (p, now) => age(p.createdAt, now) },
  { key: "m5", label: "5m", hide: "hidden xl:table-cell", value: (p) => p.change.m5, cell: (p) => <Change value={p.change.m5} /> },
  { key: "h1", label: "1h", hide: "hidden md:table-cell", value: (p) => p.change.h1, cell: (p) => <Change value={p.change.h1} /> },
  { key: "h6", label: "6h", hide: "hidden xl:table-cell", value: (p) => p.change.h6, cell: (p) => <Change value={p.change.h6} /> },
  { key: "h24", label: "24h", hide: "hidden md:table-cell", value: (p) => p.change.h24, cell: (p) => <Change value={p.change.h24} /> },
  { key: "volume", label: "Volume 24h", hide: "hidden sm:table-cell", value: (p) => p.volume.h24, cell: (p) => usd(p.volume.h24) },
  { key: "trades", label: "Trades 24h", hide: "hidden xl:table-cell", value: (p) => p.buys.h24 + p.sells.h24, cell: (p) => short(p.buys.h24 + p.sells.h24) },
  { key: "liquidity", label: "Liquidity", hide: "hidden md:table-cell", value: (p) => p.liquidity, cell: (p) => usd(p.liquidity) },
  { key: "fdv", label: "Total value", hide: "hidden lg:table-cell", value: (p) => p.fdv, cell: (p) => usd(p.fdv) },
];

export function TokenTable({ pools, now, caption }: { pools: Pool[] | null; now: number; caption: string }) {
  const [sort, setSort] = useState<{ key: string; down: boolean } | null>(null);
  const col = COLS.find((c) => c.key === sort?.key);
  const rows =
    pools && col && sort
      ? [...pools].sort((a, b) => {
          const x = col.value(a);
          const y = col.value(b);
          if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // unknown goes last either way
          return sort.down ? y - x : x - y;
        })
      : pools;

  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-line text-right text-[13px] text-mute">
          <th className="w-12 pl-2 md:pl-4"><span className="sr-only">Watchlist</span></th>
          <th className="py-1 text-left font-medium">Token</th>
          {COLS.map((c) => {
            const on = sort?.key === c.key;
            return (
              <th key={c.key} aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined} className={`font-medium last:pr-4 ${c.hide ?? ""}`}>
                <button
                  type="button"
                  onClick={() => setSort(!on ? { key: c.key, down: true } : sort.down ? { key: c.key, down: false } : null)}
                  className={`min-h-10 whitespace-nowrap pl-3 ${on ? "text-ink" : "hover:text-ink"}`}
                >
                  {c.label}
                  <span aria-hidden className="inline-block w-3.5 text-right text-sky">{on ? (sort.down ? "↓" : "↑") : ""}</span>
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows
          ? rows.map((p) => (
              <tr key={p.id} className="relative border-b border-line/60 text-right hover:bg-panel">
                <td className="relative z-10 pl-2 md:pl-4"><Star id={`${p.network}/${p.address}`} name={p.base.symbol} /></td>
                <td className="w-full max-w-0 py-2 text-left md:w-[26%]">
                  <div className="flex items-center gap-3">
                    <Avatar src={p.base.image} symbol={p.base.symbol} size={32} />
                    <div className="min-w-0">
                      <Link href={`/token/${p.network}/${p.address}`} prefetch={false} className="block truncate text-[15px] font-semibold after:absolute after:inset-0">
                        {p.base.symbol} <span className="font-medium text-mute">/ {p.quote.symbol}</span>
                      </Link>
                      <span className="block truncate text-[13px] text-mute">
                        {chainName(p.network)}
                        <span className="max-md:hidden">, {p.dex}</span>
                        <span className="md:hidden">, {usd(p.liquidity)} liquidity</span>
                      </span>
                    </div>
                  </div>
                </td>
                {COLS.map((c) => (
                  <td key={c.key} className={`whitespace-nowrap pl-3 last:pr-4 ${c.hide ?? ""}`}>
                    <span className="inline-block pr-3.5">{c.cell(p, now)}</span>
                  </td>
                ))}
              </tr>
            ))
          : Array.from({ length: 12 }, (_, i) => (
              <tr key={i} className="border-b border-line/60">
                <td />
                <td className="h-[57px]"><div className="shimmer h-4 w-40 max-w-full" /></td>
                {COLS.map((c) => <td key={c.key} className={c.hide ?? ""}><div className="shimmer ml-auto mr-3.5 h-4 w-12" /></td>)}
              </tr>
            ))}
      </tbody>
    </table>
  );
}
