import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventList } from "@/components/event-list";
import { MarketList } from "@/components/market-list";
import { TOPICS } from "@/lib/events";
import { MARKET } from "@/lib/onchain";

export const metadata: Metadata = {
  title: "Predictions",
  description: "Bet Yes or No on real events with free test tokens, and follow live odds.",
};

export default async function Predictions({ searchParams }: PageProps<"/predictions">) {
  const q = await searchParams;
  const topic = TOPICS.find((t) => t.id === q.topic)?.id ?? "all";
  const Title = MARKET ? "h2" : "h1";
  return (
    <>
      {MARKET && <MarketList start={Date.now()} />}
      <section className="px-4 py-6 md:px-6">
        <Title className="text-2xl font-bold">Live odds on real events</Title>
        <p className="mt-1 text-mute">
          What people expect right now, from <a className="text-sky hover:underline" href="https://polymarket.com" target="_blank" rel="noreferrer">Polymarket</a>. These are only to read here.
        </p>
        <nav aria-label="Topics" className="my-4 flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TOPICS.map((t) => (
            <Link key={t.id} href={t.id === "all" ? "/predictions" : `/predictions?topic=${t.id}`} scroll={false} prefetch={false} aria-current={t.id === topic ? "page" : undefined} className={`flex min-h-10 shrink-0 items-center rounded-md px-3.5 ${t.id === topic ? "bg-navy text-white" : "text-mute hover:bg-panel hover:text-ink"}`}>{t.name}</Link>
          ))}
        </nav>
        <Suspense key={topic} fallback={<div aria-busy="true" className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3"><span className="sr-only">Loading events</span>{Array.from({ length: 6 }, (_, i) => <div key={i} className="shimmer h-44" />)}</div>}>
          <EventList topic={topic} />
        </Suspense>
      </section>
    </>
  );
}
