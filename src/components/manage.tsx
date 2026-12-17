"use client";
import Link from "next/link";
import { Suspense, use, useState } from "react";
import { isAddressEqual, parseUnits } from "viem";
import { useConnection } from "wagmi";
import { marketAbi } from "@/lib/abi";
import type { Suggestion } from "@/lib/events";
import { FEED_DECIMALS, FEEDS, MARKET, questionOf, stageOf, strikeText, when } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";
import { Problem } from "./bits";
import { SettleButtons } from "./market-actions";
import { StepNote } from "./market-bits";
import { Skeleton } from "./skeleton";
import { useNow } from "./use-live";
import { useFeedPrice, useMarkets, useSteps } from "./use-market";
import { WalletButton } from "./wallet";

const field = "h-11 w-full rounded-lg border border-line bg-panel px-3 text-base";
const button = "min-h-11 rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up disabled:opacity-60";

/** Writes a time the way a date picker expects it, in local time. */
const forInput = (ms: number) => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};
const seconds = (local: string) => Math.floor(new Date(local).getTime() / 1000);

export function Manage({ ideas, start }: { ideas: Promise<Suggestion[]>; start: number }) {
  const device = useNow(start) / 1000;
  const { address, chainId } = useConnection();
  const { data, isError, refetch } = useMarkets();
  const now = device + (data?.skew ?? 0);

  if (!address || chainId !== chain.id) {
    return <div className="m-auto max-w-xs px-6 py-16 text-center"><p className="mb-4 text-mute">Connect the owner&apos;s wallet to manage questions.</p><WalletButton wide /></div>;
  }
  if (!data) return isError ? <Problem status={0} retry={() => void refetch()} /> : <Skeleton />;
  if (!isAddressEqual(address, data.owner)) {
    return <p className="m-auto px-6 py-16 text-center text-mute">Only the owner can manage questions. <Link className="text-sky hover:underline" href="/predictions">See open questions</Link></p>;
  }
  const due = data.markets.filter((m) => ["ready", "expired"].includes(stageOf(m, now)));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6">
      <h1 className="text-2xl font-bold">Manage questions</h1>
      <section className="mt-6">
        <h2 className="text-lg font-bold">Waiting for a result</h2>
        {due.length ? (
          <ul className="mt-2">
            {due.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4">
                <div className="min-w-0 flex-1 basis-64"><Link href={`/predictions/${m.id}`} className="font-semibold hover:text-sky">{questionOf(m)}</Link><p className="text-mute">Due {when(m.resolvesAt)}</p></div>
                <SettleButtons market={m} now={now} isOwner />
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-mute">Nothing to settle right now.</p>}
      </section>
      <div className="mt-8 grid gap-10 border-t border-line pt-6 md:grid-cols-2">
        <PriceForm />
        <EventForm ideas={ideas} />
      </div>
    </div>
  );
}

function PriceForm() {
  const steps = useSteps();
  const [feed, setFeed] = useState<(typeof FEEDS)[number]>(FEEDS[0]);
  const [strike, setStrike] = useState("");
  const [at, setAt] = useState(() => forInput(Math.ceil((Date.now() + 2 * 86_400_000) / 3_600_000) * 3_600_000));
  const price = useFeedPrice(feed.address).data?.price;
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const settles = seconds(at);
        const ok = await steps.run(
          () => [{ label: "Add question", address: MARKET!, abi: marketAbi, functionName: "createPriceMarket", args: [feed.address, parseUnits(strike as `${number}`, FEED_DECIMALS), settles - 3600, settles] }],
          "Question added.",
        );
        if (ok) setStrike("");
      }}
    >
      <h2 className="text-lg font-bold">Add a price question</h2>
      <div>
        <label htmlFor="asset" className="mb-1 block text-mute">Asset</label>
        <select id="asset" className={field} value={feed.asset} onChange={(e) => setFeed(FEEDS.find((f) => f.asset === e.target.value) ?? FEEDS[0])}>
          {FEEDS.map((f) => <option key={f.asset}>{f.asset}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="strike" className="mb-1 block text-mute">Will it be above this price in dollars?{price !== undefined && ` Now ${strikeText(price)}`}</label>
        <input id="strike" required inputMode="decimal" pattern="\d{1,9}(\.\d{1,8})?" title="A number, like 1500" className={field} value={strike} onChange={(e) => setStrike(e.target.value.replace(/[,$\s]/g, ""))} />
      </div>
      <div>
        <label htmlFor="price-at" className="mb-1 block text-mute">Date and time of the price, in your time. Betting closes 1 hour before.</label>
        <input id="price-at" required type="datetime-local" className={field} value={at} onChange={(e) => setAt(e.target.value)} />
      </div>
      <button className={button} disabled={!!steps.busy}>Add question</button>
      <StepNote steps={steps} />
    </form>
  );
}

function EventForm({ ideas }: { ideas: Promise<Suggestion[]> }) {
  const steps = useSteps();
  const [question, setQuestion] = useState("");
  const [closes, setCloses] = useState("");
  const [result, setResult] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await steps.run(
          () => [{ label: "Add question", address: MARKET!, abi: marketAbi, functionName: "createEventMarket", args: [question.trim(), seconds(closes), seconds(result)] }],
          "Question added.",
        );
        if (ok) setQuestion("");
      }}
    >
      <h2 className="text-lg font-bold">Add an event question</h2>
      <div>
        <label htmlFor="question" className="mb-1 block text-mute">A Yes or No question</label>
        <input id="question" required maxLength={160} className={field} value={question} onChange={(e) => setQuestion(e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="closes" className="mb-1 block text-mute">Betting closes</label><input id="closes" required type="datetime-local" className={field} value={closes} onChange={(e) => setCloses(e.target.value)} /></div>
        <div><label htmlFor="result" className="mb-1 block text-mute">Result known from</label><input id="result" required type="datetime-local" className={field} value={result} onChange={(e) => setResult(e.target.value)} /></div>
      </div>
      <p className="text-mute">Close betting before the event starts, so nobody can bet once they know the answer. You then have 3 days to enter the result.</p>
      <button className={button} disabled={!!steps.busy}>Add question</button>
      <StepNote steps={steps} />
      <Suspense fallback={<p role="status" className="text-mute">Loading ideas…</p>}>
        <Ideas
          ideas={ideas}
          onPick={(s) => {
            const end = Date.parse(s.endsAt);
            setQuestion(s.question.slice(0, 160));
            // Leave a gap, because the answer is often clear before the official end.
            setCloses(forInput(Math.max(Date.now() + 3_600_000, end - Math.min(86_400_000, (end - Date.now()) / 2))));
            setResult(forInput(end));
          }}
        />
      </Suspense>
    </form>
  );
}

function Ideas({ ideas, onPick }: { ideas: Promise<Suggestion[]>; onPick: (s: Suggestion) => void }) {
  const list = use(ideas);
  if (!list.length) return null;
  return (
    <div>
      <h3 className="mb-1 font-bold">Ideas from live events</h3>
      <ul>
        {list.map((s) => (
          <li key={s.question}>
            <button type="button" onClick={() => onPick(s)} className="flex min-h-11 w-full items-center justify-between gap-4 border-t border-line py-2 text-left hover:text-sky">
              <span>{s.question}</span><span className="text-mute">{Math.round(s.chance * 100)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
