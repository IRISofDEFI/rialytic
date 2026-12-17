import { TokenList } from "@/components/token-list";
import { CHAINS } from "@/lib/chains";
import { parsePools, paths, VIEWS, type View } from "@/lib/market";
import { firstLoad } from "@/lib/server";

export default async function Home({ searchParams }: PageProps<"/">) {
  const q = await searchParams;
  const view: View = VIEWS.find((v) => v === q.view) ?? "trending";
  const chain = CHAINS.find((c) => c.id === q.chain)?.id ?? (view === "top" ? "eth" : null);
  const json = await firstLoad(paths.list(view, chain));
  return (
    <TokenList key={`${view}-${chain}`} view={view} chain={chain} initial={json ? parsePools(json) : null} start={Date.now()} />
  );
}
