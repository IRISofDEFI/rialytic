import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { MyBets } from "@/components/my-bets";
import { MARKET } from "@/lib/onchain";

export const metadata: Metadata = { title: "My bets" };

export default async function Page() {
  if (!MARKET) notFound();
  await connection();
  return <MyBets start={Date.now()} />;
}
