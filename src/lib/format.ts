const SUB = "₀₁₂₃₄₅₆₇₈₉";

/** Tiny prices shorten their zeros: 0.00000369 becomes 0.0₅369. */
export function plainPrice(n: number): string {
  if (n === 0) return "0";
  const a = Math.abs(n);
  if (a >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (a >= 1) return n.toFixed(a >= 100 ? 2 : 4);
  const zeros = -Math.floor(Math.log10(a)) - 1;
  if (zeros < 4) return n.toFixed(zeros + 4);
  const exp = a.toExponential(3);
  const [m = "0", e = "0"] = exp.split("e");
  const z = -Number(e) - 1; // after rounding, which can drop a zero
  const digits = m.replace(".", "").replace(/0+$/, "") || "0";
  return `${n < 0 ? "-" : ""}0.0${[...String(z)].map((d) => SUB[Number(d)]).join("")}${digits}`;
}
export const price = (n: number | null) => (n === null ? "–" : `$${plainPrice(n)}`);

export function short(n: number | null): string {
  if (n === null) return "–";
  const a = Math.abs(n);
  if (a < 1) return n === 0 ? "0" : "<1";
  // Pick the unit after rounding, so 999,960 reads 1M and not 1000K.
  for (const [size, unit] of [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]] as const) {
    if (a >= size * 0.9995) {
      const v = n / size;
      return `${v.toFixed(Math.abs(v) >= 99.95 ? 0 : Math.abs(v) >= 9.995 ? 1 : 2)}${unit}`;
    }
  }
  return n.toFixed(0);
}
export const usd = (n: number | null) => (n === null ? "–" : n > 0 && n < 1 ? "<$1" : `$${short(n)}`);

export function percent(n: number | null): string {
  if (n === null) return "–";
  const a = Math.abs(n);
  const body = a >= 1000 ? short(a) : a.toFixed(a >= 100 ? 0 : 1);
  return `${n < 0 && Number(body) !== 0 ? "-" : Number(body) === 0 ? "" : "+"}${body}%`;
}

export function age(iso: string | null, now: number): string {
  if (!iso) return "–";
  const m = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(m)) return "–";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  if (m < 1440 * 60) return `${Math.floor(m / 1440)}d`;
  if (m < 1440 * 365) return `${Math.floor(m / 43200)}mo`;
  return `${Math.floor(m / 525600)}y`;
}
export const cut = (s: string) => (s.length > 12 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s);
