"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { chainName } from "@/lib/chains";
import { price, usd } from "@/lib/format";
import { load } from "@/lib/load";
import { parsePools, paths, type Pool } from "@/lib/market";
import { Avatar, Change } from "./bits";

type Result = { q: string; pools: Pool[]; failed: boolean };

export function Search() {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const q = text.trim().slice(0, 80);

  useEffect(() => {
    if (q.length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        const pools = parsePools(await load(paths.search(q), stop.signal));
        if (!stop.signal.aborted) { setResult({ q, pools: pools.slice(0, 12), failed: false }); setPick(0); }
      } catch {
        if (!stop.signal.aborted) setResult({ q, pools: [], failed: true });
      }
    }, 450);
    return () => { clearTimeout(t); stop.abort(); };
  }, [q]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement).closest("input, textarea, select")) { e.preventDefault(); input.current?.focus(); }
    };
    const click = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("keydown", key);
    addEventListener("pointerdown", click);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", click); };
  }, []);

  const ready = result?.q === q ? result : null;
  const go = (p: Pool) => { setOpen(false); setText(""); input.current?.blur(); router.push(`/token/${p.network}/${p.address}`); };
  const show = open && q.length >= 2;

  return (
    <div ref={box} className="relative order-last w-full sm:order-none sm:ml-auto sm:w-64 xl:w-80">
      <input
        ref={input}
        id="search"
        type="search"
        role="combobox"
        aria-label="Search tokens"
        aria-expanded={show}
        aria-controls="search-results"
        aria-activedescendant={show && ready?.pools[pick] ? `result-${pick}` : undefined}
        autoComplete="off"
        spellCheck={false}
        maxLength={80}
        placeholder="Search name or address"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          const n = ready?.pools.length ?? 0;
          if (e.key === "Escape") setOpen(false);
          if (!n) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setPick((pick + 1) % n); }
          if (e.key === "ArrowUp") { e.preventDefault(); setPick((pick - 1 + n) % n); }
          if (e.key === "Enter" && ready?.pools[pick]) go(ready.pools[pick]);
        }}
        className="h-11 w-full rounded-lg border border-line bg-panel px-3.5 text-base placeholder:text-mute sm:text-sm"
      />
      {show && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 max-h-[70dvh] overflow-y-auto rounded-lg border border-line bg-panel py-1 shadow-2xl sm:left-auto sm:w-[26rem]">
          <ul id="search-results" role="listbox" aria-label="Search results">
            {ready?.pools.map((p, i) => (
              <li key={p.id} id={`result-${i}`} role="option" aria-selected={i === pick} onPointerEnter={() => setPick(i)} onClick={() => go(p)} className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 ${i === pick ? "bg-raised" : ""}`}>
                <Avatar src={p.base.image} symbol={p.base.symbol} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.base.symbol} <span className="font-medium text-mute">/ {p.quote.symbol}</span></span>
                  <span className="block truncate text-[13px] text-mute">{chainName(p.network)}, {usd(p.liquidity)} liquidity</span>
                </span>
                <span className="text-right"><span className="block">{price(p.price)}</span><Change value={p.change.h24} /></span>
              </li>
            ))}
          </ul>
          {!ready?.pools.length && (
            <p role="status" className="px-4 py-3 text-mute">
              {!ready ? "Searching…" : ready.failed ? "Search is busy. Try again in a moment." : "No tokens match that."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
