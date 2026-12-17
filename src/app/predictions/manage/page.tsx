import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Manage } from "@/components/manage";
import { getEvents } from "@/lib/events-server";
import { MARKET } from "@/lib/onchain";

export const metadata: Metadata = { title: "Manage questions", robots: { index: false } };
export const dynamic = "force-dynamic";

async function getIdeas() {
  const lists = await Promise.all([getEvents("culture"), getEvents("politics"), getEvents("crypto")]);
  const seen = new Set<string>();
  return lists.flatMap((l) => l?.suggestions.slice(0, 5) ?? []).filter((s) => !seen.has(s.question) && !!seen.add(s.question));
}

export default function Page() {
  if (!MARKET) notFound();
  // Not awaited: the forms should be usable while the ideas load.
  return <Manage ideas={getIdeas()} start={Date.now()} />;
}
