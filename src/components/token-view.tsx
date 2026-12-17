"use client";
import { useCallback, useState } from "react";
import { chainName, tokenUrl, txUrl, walletUrl } from "@/lib/chains";
import { age, cut, price, short, usd } from "@/lib/format";
import {
  parseCandles,
  parseInfo,
  parsePools,
  parseTrades,
  paths,
  TIMEFRAMES,
  type Pool,
  type Span,
  type Timeframe,
  type TokenInfo,
} from "@/lib/market";
import { warningSigns, worst, type Level } from "@/lib/signs";
import { Avatar, Change, Problem } from "./bits";
import { Chart } from "./chart";
import { Skeleton } from "./skeleton";
import { useLive, useNow } from "./use-live";
import { Star } from "./watch";

const firstPool = (j: unknown) => parsePools(j)[0] ?? null;
const TONE: Record<Level, string> = { good: "text-up", care: "text-care", danger: "text-down", unknown: "text-mute" };
const MARK: Record<Level, string> = { good: "✓", care: "!", danger: "✕", unknown: "?" };
const VERDICT: Record<Level, string> = {
  danger: "Be careful",
  care: "Some things to check",
  good: "No warning signs found",
  unknown: "Not enough data",
};
const SPANS: [Span, string][] = [["m5", "5m"], ["h1", "1h"], ["h6", "6h"], ["h24", "24h"]];

type Props = { network: string; address: string; initial: Pool | null; start: number };

export function TokenView({ network, address, initial, start }: Props) {
  const now = useNow(start);
  const [frame, setFrame] = useState<Timeframe>("1h");
  const pool = useLive(paths.pool(network, address), firstPool, 60_000, initial);
  const candles = useLive(paths.candles(network, address, frame), parseCandles, 60_000);
  const p = pool.data;
  const token = p?.base.address ?? "";
  const readInfo = useCallback((j: unknown): TokenInfo | null => parseInfo(j, token), [token]);
  const info = useLive(token ? paths.info(network, address) : null, readInfo, 1_800_000);

  if (!p) return pool.failed !== null ? <Problem status={pool.failed} retry={pool.retry} /> : <Skeleton />;

  const signs = warningSigns(p, info.data, now);
  const overall = worst(signs);
  const stats: [string, React.ReactNode][] = [
    ["24h change", <Change key="c" value={p.change.h24} />],
    ["24h volume", usd(p.volume.h24)],
    ["Liquidity", usd(p.liquidity)],
    [p.marketCap ? "Market cap" : "Total value", usd(p.marketCap ?? p.fdv)],
    ["Pair age", age(p.createdAt, now)],
  ];

  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col lg:border-r lg:border-line">
        <div className="flex flex-wrap items-center gap-x-9 gap-y-3 border-b border-line px-4 py-3.5 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={p.base.image} symbol={p.base.symbol} size={40} />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold">
                {p.base.symbol} <span className="font-medium text-mute">/ {p.quote.symbol}</span>
              </h1>
              <p className="truncate text-[13px] text-mute">{chainName(network)}, {p.dex}</p>
            </div>
          </div>
          <p className="text-2xl font-bold max-sm:ml-auto">{price(p.price)}</p>
          <dl className="grid w-full grid-cols-3 gap-x-9 gap-y-2 sm:flex sm:w-auto sm:flex-wrap">
            {stats.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[13px] text-mute">{k}</dt>
                <dd className="text-[15px] font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="xl:ml-auto"><Star id={`${network}/${address}`} name={p.base.symbol} label /></div>
        </div>

        <div role="group" aria-label="Chart timeframe" className="flex gap-1 px-3 pt-2 md:px-5">
          {TIMEFRAMES.map((t) => (
            <button key={t} type="button" aria-pressed={t === frame} onClick={() => setFrame(t)} className={`min-h-10 min-w-11 rounded-md px-3 ${t === frame ? "bg-navy text-white" : "text-mute hover:text-ink"}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="h-[22rem] md:h-[30rem]">
          {candles.data?.length ? (
            <Chart data={candles.data} frame={frame} label={`${p.base.symbol} price chart, ${frame} candles`} />
          ) : candles.data ? (
            <p className="grid h-full place-items-center px-6 text-center text-mute">No chart for this pair yet. Try a shorter timeframe.</p>
          ) : candles.failed !== null ? (
            <Problem status={candles.failed} retry={candles.retry} />
          ) : (
            <p role="status" className="grid h-full place-items-center text-mute">Loading chart…</p>
          )}
        </div>
        <Trades network={network} address={address} symbol={p.base.symbol} now={now} />
      </div>

      <aside className="border-t border-line lg:border-t-0">
        <section className="border-b border-line p-5">
          <h2 className="text-[13px] text-mute">Warning signs</h2>
          <p className={`text-lg font-bold ${TONE[overall]}`}>{VERDICT[overall]}</p>
          <ul className="mt-3 space-y-3">
            {signs.map((s) => (
              <li key={s.id} className="flex gap-3">
                <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full bg-raised text-xs font-bold ${TONE[s.level]}`}>{MARK[s.level]}</span>
                <span>
                  <span className="block font-semibold">{s.title}</span>
                  <span className="block text-[13px] text-mute">{s.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-mute">These are simple checks on public data. A token can pass them and still be a scam.</p>
        </section>
        <section className="border-b border-line p-5">
          <h2 className="mb-3 text-[15px] font-bold">Buying and selling</h2>
          <table className="w-full text-right">
            <thead className="text-[13px] text-mute">
              <tr className="[&_th]:font-medium"><th className="text-left">Last</th><th>Change</th><th>Buys</th><th>Sells</th></tr>
            </thead>
            <tbody>
              {SPANS.map(([s, name]) => (
                <tr key={s}>
                  <td className="py-1 text-left text-mute">{name}</td>
                  <td><Change value={p.change[s]} /></td>
                  <td>{short(p.buys[s])}</td>
                  <td>{short(p.sells[s])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="p-5">
          <h2 className="mb-3 text-[15px] font-bold">Details</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 [&_dd]:truncate [&_dd]:text-right [&_dt]:text-mute">
            <dt>Token</dt><dd><Out href={tokenUrl(network, p.base.address)}>{cut(p.base.address)}</Out></dd>
            <dt>Pool</dt><dd><Out href={`https://www.geckoterminal.com/${network}/pools/${address}`}>{cut(address)}</Out></dd>
            <dt>Total value</dt><dd>{usd(p.fdv)}</dd>
            <dt>Holders</dt><dd>{short(info.data?.holders ?? null)}</dd>
          </dl>
        </section>
      </aside>
    </div>
  );
}

function Out({ href, children }: { href: string | null; children: React.ReactNode }) {
  return href ? <a href={href} target="_blank" rel="noreferrer" className="text-sky hover:underline">{children}</a> : <>{children}</>;
}

function Trades({ network, address, symbol, now }: { network: string; address: string; symbol: string; now: number }) {
  const { data, failed, retry } = useLive(paths.trades(network, address), parseTrades, 30_000);
  return (
    <section className="border-t border-line">
      <h2 className="px-4 py-3 text-[15px] font-bold md:px-6">Latest trades</h2>
      {data?.length ? (
        <div className="max-h-[28rem] overflow-y-auto">
          <table className="w-full text-right">
            <thead className="sticky top-0 bg-bg text-[13px] text-mute">
              <tr className="[&_th]:pb-2 [&_th]:font-medium">
                <th className="pl-4 text-left md:pl-6">Age</th>
                <th className="text-left">Type</th>
                <th>Price</th>
                <th className="max-sm:hidden">{symbol}</th>
                <th className="max-md:pr-4">Value</th>
                <th className="max-md:hidden">Wallet</th>
                <th className="pr-6 max-md:hidden">Trade</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 60).map((t) => (
                <tr key={t.id} className="border-t border-line/60 [&_td]:py-2">
                  <td className="pl-4 text-left text-mute md:pl-6"><time dateTime={t.time}>{age(t.time, now)}</time></td>
                  <td className={`text-left font-semibold ${t.kind === "buy" ? "text-up" : "text-down"}`}>{t.kind === "buy" ? "Buy" : "Sell"}</td>
                  <td>{price(t.price)}</td>
                  <td className="max-sm:hidden">{short(t.amount)}</td>
                  <td className="max-md:pr-4">{usd(t.value)}</td>
                  <td className="max-md:hidden"><Out href={walletUrl(network, t.wallet)}>{cut(t.wallet)}</Out></td>
                  <td className="pr-6 max-md:hidden"><Out href={txUrl(network, t.tx)}>View</Out></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : data ? (
        <p className="px-6 pb-10 text-mute">No trades in the last 24 hours.</p>
      ) : failed !== null ? (
        <Problem status={failed} retry={retry} />
      ) : (
        <p role="status" className="px-6 pb-10 text-mute">Loading trades…</p>
      )}
    </section>
  );
}
