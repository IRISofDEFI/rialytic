import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TokenView } from "@/components/token-view";
import { chainName } from "@/lib/chains";
import { price } from "@/lib/format";
import { isAddress, isNetwork, parsePools, paths } from "@/lib/market";
import { fromGecko } from "@/lib/server";

type Props = PageProps<"/token/[network]/[address]">;

async function read(params: Props["params"]) {
  const raw = await params;
  const network = decodeURIComponent(raw.network);
  const address = decodeURIComponent(raw.address);
  if (!isNetwork(network) || !isAddress(address)) notFound();
  const { status, json } = await fromGecko(paths.pool(network, address));
  if (status === 404) notFound();
  return { network, address, pool: json ? (parsePools(json)[0] ?? null) : null };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pool } = await read(params);
  if (!pool) return { title: "Token" };
  return {
    title: `${pool.base.symbol} ${price(pool.price)}`,
    description: `Live ${pool.base.symbol} / ${pool.quote.symbol} price, chart and trades on ${chainName(pool.network)}.`,
  };
}

export default async function TokenPage({ params }: Props) {
  const { network, address, pool } = await read(params);
  return <TokenView key={`${network}/${address}`} network={network} address={address} initial={pool} start={Date.now()} />;
}
