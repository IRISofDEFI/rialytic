import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketView } from "@/components/market-view";
import { MARKET } from "@/lib/onchain";

export const metadata: Metadata = { title: "Prediction" };

export default async function Page({ params }: PageProps<"/predictions/[id]">) {
  const { id } = await params;
  if (!MARKET || !/^\d{1,9}$/.test(id)) notFound();
  return <MarketView id={Number(id)} start={Date.now()} />;
}
