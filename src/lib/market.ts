/**
 * Reads GeckoTerminal's public API and turns its answers into the shapes the app uses.
 * Everything here is pure, so the server, the browser and the tests share it.
 */
export const GECKO = "https://api.geckoterminal.com/api/v2";

export type Span = "m5" | "h1" | "h6" | "h24";
export type Token = { address: string; symbol: string; name: string; image: string | null };
export type Pool = {
  id: string;
  network: string;
  address: string;
  name: string;
  dex: string;
  base: Token;
  quote: Token;
  price: number | null;
  change: Record<Span, number | null>;
  volume: Record<Span, number>;
  buys: Record<Span, number>;
  sells: Record<Span, number>;
  liquidity: number | null;
  fdv: number | null;
  marketCap: number | null;
  createdAt: string | null;
};
export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Trade = {
  id: string;
  time: string;
  kind: "buy" | "sell";
  price: number | null;
  amount: number | null;
  value: number | null;
  wallet: string;
  tx: string;
};
export type TokenInfo = {
  holders: number | null;
  top10: number | null;
  honeypot: boolean | null;
  canMint: boolean | null;
  canFreeze: boolean | null;
};

const SPANS: Span[] = ["m5", "h1", "h6", "h24"];
const INCLUDE = "include=base_token,quote_token,dex";

// ---------- request paths ----------

export type View = "trending" | "new" | "top";
export const VIEWS: View[] = ["trending", "new", "top"];
export type Timeframe = "5m" | "15m" | "1h" | "4h" | "1d";
const FRAMES: Record<Timeframe, [string, number]> = {
  "5m": ["minute", 5],
  "15m": ["minute", 15],
  "1h": ["hour", 1],
  "4h": ["hour", 4],
  "1d": ["day", 1],
};
export const TIMEFRAMES = Object.keys(FRAMES) as Timeframe[];

export const paths = {
  list(view: View, network: string | null, page = 1) {
    // "Top" needs a chain: GeckoTerminal has no all-chain list of it.
    const name = view === "trending" ? "trending_pools" : view === "new" ? "new_pools" : "pools";
    const scope = network ? `networks/${network}/` : view === "top" ? "networks/eth/" : "networks/";
    const sort = view === "top" ? "&sort=h24_volume_usd_desc" : "";
    return `${scope}${name}?${INCLUDE}&page=${page}${sort}`;
  },
  search: (q: string) => `search/pools?${INCLUDE}&query=${encodeURIComponent(q)}`,
  pool: (n: string, a: string) => `networks/${n}/pools/${a}?${INCLUDE}`,
  many: (n: string, list: string[]) => `networks/${n}/pools/multi/${list.join(",")}?${INCLUDE}`,
  info: (n: string, a: string) => `networks/${n}/pools/${a}/info`,
  trades: (n: string, a: string) => `networks/${n}/pools/${a}/trades`,
  candles(n: string, a: string, frame: Timeframe) {
    const [unit, aggregate] = FRAMES[frame];
    return `networks/${n}/pools/${a}/ohlcv/${unit}?aggregate=${aggregate}&limit=300&currency=usd`;
  },
};

const NET = "[a-z0-9_-]{1,40}";
const ADDR = "[A-Za-z0-9:_.-]{20,140}";
export const isNetwork = (v: string) => new RegExp(`^${NET}$`).test(v);
export const isAddress = (v: string) => new RegExp(`^${ADDR}$`).test(v) && !v.includes("..");

/** The only requests our server will pass on, with how long each answer is kept (seconds). */
const ALLOWED: [RegExp, number][] = [
  [new RegExp(`^networks/(${NET}/)?(trending_pools|pools)$`), 60],
  [new RegExp(`^networks/(${NET}/)?new_pools$`), 45],
  [/^search\/pools$/, 120],
  [new RegExp(`^networks/${NET}/pools/multi/${ADDR}(,${ADDR}){0,29}$`), 60],
  [new RegExp(`^networks/${NET}/pools/${ADDR}/info$`), 1800],
  [new RegExp(`^networks/${NET}/pools/${ADDR}/trades$`), 30],
  [new RegExp(`^networks/${NET}/pools/${ADDR}/ohlcv/(minute|hour|day)$`), 60],
  [new RegExp(`^networks/${NET}/pools/${ADDR}$`), 45],
];
const PARAMS: Record<string, RegExp> = {
  include: /^base_token,quote_token,dex$/,
  page: /^([1-9]|10)$/,
  sort: /^h24_volume_usd_desc$/,
  query: /^[\s\S]{1,80}$/,
  aggregate: /^(1|4|5|15)$/,
  limit: /^300$/,
  currency: /^usd$/,
};

/** Returns a safe path and cache time, or null when the request is not one of ours. */
export function checkPath(path: string, params: URLSearchParams): { path: string; ttl: number } | null {
  if (path.includes("..")) return null;
  const rule = ALLOWED.find(([re]) => re.test(path));
  if (!rule) return null;
  const clean = new URLSearchParams();
  for (const key of Object.keys(PARAMS)) {
    const v = params.get(key);
    if (v === null) continue;
    if (!PARAMS[key]!.test(v)) return null;
    clean.set(key, v);
  }
  for (const key of params.keys()) if (!(key in PARAMS)) return null;
  const q = clean.toString();
  return { path: q ? `${path}?${q}` : path, ttl: rule[1] };
}

// ---------- answers ----------

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const https = (v: unknown) => (typeof v === "string" && v.startsWith("https://") ? v : null);
const spans = <T>(fn: (s: Span) => T) => Object.fromEntries(SPANS.map((s) => [s, fn(s)])) as Record<Span, T>;

function toPool(raw: any, extra: Map<string, any>): Pool | null {
  const a = raw?.attributes;
  if (!a?.address || typeof raw.id !== "string") return null;
  // Ids look like "base_0xabc", and some chains have underscores of their own.
  const network = raw.id.slice(0, raw.id.length - String(a.address).length - 1);
  const [left = "?", right = "?"] = String(a.name ?? "").split(" / ");
  const token = (key: string, fallback: string): Token => {
    const id: string = raw.relationships?.[key]?.data?.id ?? "";
    const t = extra.get(id)?.attributes;
    return {
      address: t?.address ?? id.slice(network.length + 1),
      symbol: t?.symbol || fallback,
      name: t?.name || fallback,
      image: https(t?.image_url),
    };
  };
  const dexId: string = raw.relationships?.dex?.data?.id ?? "";
  return {
    id: raw.id,
    network,
    address: a.address,
    name: a.name ?? "",
    dex: extra.get(dexId)?.attributes?.name ?? dexId,
    base: token("base_token", left),
    quote: token("quote_token", right.split(" ")[0] ?? "?"),
    price: num(a.base_token_price_usd),
    change: spans((s) => num(a.price_change_percentage?.[s])),
    volume: spans((s) => num(a.volume_usd?.[s]) ?? 0),
    buys: spans((s) => num(a.transactions?.[s]?.buys) ?? 0),
    sells: spans((s) => num(a.transactions?.[s]?.sells) ?? 0),
    liquidity: num(a.reserve_in_usd),
    fdv: num(a.fdv_usd),
    marketCap: num(a.market_cap_usd),
    createdAt: a.pool_created_at ?? null,
  };
}

export function parsePools(json: any): Pool[] {
  const extra = new Map<string, any>((json?.included ?? []).map((x: any) => [x.id, x]));
  const rows = Array.isArray(json?.data) ? json.data : json?.data ? [json.data] : [];
  const seen = new Set<string>();
  return rows
    .map((r: any) => toPool(r, extra))
    .filter((p: Pool | null): p is Pool => !!p && !seen.has(p.id) && !!seen.add(p.id));
}

export function parseCandles(json: any): Candle[] {
  const list: any[] = json?.data?.attributes?.ohlcv_list ?? [];
  const byTime = new Map<number, Candle>();
  for (const row of list) {
    const [time, open, high, low, close, volume] = row.map(Number);
    if ([time, open, high, low, close].every(Number.isFinite)) {
      byTime.set(time, { time, open, high, low, close, volume: volume || 0 });
    }
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export function parseTrades(json: any): Trade[] {
  return (json?.data ?? []).map((t: any) => {
    const a = t.attributes;
    const buy = a.kind === "buy";
    return {
      id: t.id,
      time: a.block_timestamp,
      kind: buy ? "buy" : "sell",
      // A buy swaps into the token, a sell swaps out of it.
      price: num(buy ? a.price_to_in_usd : a.price_from_in_usd),
      amount: num(buy ? a.to_token_amount : a.from_token_amount),
      value: num(a.volume_in_usd),
      wallet: a.tx_from_address ?? "",
      tx: a.tx_hash ?? "",
    };
  });
}

/** Asks for the traded token's row. The answer lists both tokens in the pool. */
export function parseInfo(json: any, tokenAddress: string): TokenInfo | null {
  const row = (json?.data ?? []).find(
    (d: any) => String(d?.attributes?.address).toLowerCase() === tokenAddress.toLowerCase(),
  )?.attributes;
  if (!row) return null;
  // null means "none found" for EVM tokens that were checked, so only a clear yes or no counts.
  const power = (v: unknown) => (v === "yes" ? true : v === "no" ? false : typeof v === "string" && v ? true : null);
  return {
    holders: num(row.holders?.count),
    top10: num(row.holders?.distribution_percentage?.top_10),
    honeypot: typeof row.is_honeypot === "boolean" ? row.is_honeypot : row.is_honeypot === "yes" ? true : null,
    canMint: power(row.mint_authority),
    canFreeze: power(row.freeze_authority),
  };
}
