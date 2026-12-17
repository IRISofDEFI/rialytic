"use client";
import { useState } from "react";
import { percent } from "@/lib/format";

export function Avatar({ src, symbol, size = 28 }: { src: string | null; symbol: string; size?: number }) {
  const [bad, setBad] = useState<string | null>(null);
  if (src && bad !== src) {
    return <img src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(src)} className="shrink-0 rounded-full bg-raised object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-navy font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {[...symbol.replace(/^\$/, "")][0]?.toUpperCase() ?? "?"}
    </span>
  );
}

export function Change({ value }: { value: number | null }) {
  const text = percent(value);
  const tone = text.startsWith("+") ? "text-up" : text.startsWith("-") ? "text-down" : "text-mute";
  return <span className={tone}>{text}</span>;
}

export function Problem({ status, retry }: { status: number; retry: () => void }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-base font-semibold">
        {status === 404 ? "We couldn't find that." : status === 429 ? "The free data source is busy." : "Prices didn't load."}
      </p>
      <p className="mt-1 text-mute">
        {status === 404 ? "Check the address or search for the token." : "We'll try again in a few seconds."}
      </p>
      {status !== 404 && (
        <button type="button" onClick={retry} className="mt-4 min-h-11 rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up">Try now</button>
      )}
    </div>
  );
}
