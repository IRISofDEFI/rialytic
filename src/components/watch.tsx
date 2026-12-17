"use client";
import { useSyncExternalStore } from "react";

const KEY = "rialytic-watchlist";
const NONE: string[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let list: string[] = NONE;

function read(): string[] {
  let next: string | null = null;
  try { next = localStorage.getItem(KEY); } catch { return list; }
  if (next === raw) return list;
  raw = next;
  try {
    const v: unknown = JSON.parse(next ?? "[]");
    list = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : NONE;
  } catch { list = NONE; }
  return list;
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  addEventListener("storage", fn);
  return () => { listeners.delete(fn); removeEventListener("storage", fn); };
}

/** Saved pairs as "network/address", kept on this device only. Null until the browser has loaded. */
export const useWatchlist = () => useSyncExternalStore<string[] | null>(subscribe, read, () => null);

export function Star({ id, name, label }: { id: string; name: string; label?: boolean }) {
  const on = useWatchlist()?.includes(id) ?? false;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? "Remove" : "Add"} ${name} ${on ? "from" : "to"} watchlist`}
      onClick={() => {
        const now = read();
        const next = on ? now.filter((x) => x !== id) : [id, ...now].slice(0, 100);
        list = next;
        raw = JSON.stringify(next);
        try { localStorage.setItem(KEY, raw); } catch { /* private mode: kept until the tab closes */ }
        listeners.forEach((f) => f());
      }}
      className={`inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg ${on ? "text-sky" : "text-slate hover:text-ink"} ${label ? "border border-line px-3" : ""}`}
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
        <path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9z" />
      </svg>
      {label && <span className="text-ink">{on ? "Watching" : "Watch"}</span>}
    </button>
  );
}
