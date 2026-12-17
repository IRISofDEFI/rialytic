export type Chain = { id: string; name: string; explorer?: string };

/** Chains offered in the filter. GeckoTerminal ids, so they go straight into requests. */
export const CHAINS: Chain[] = [
  { id: "eth", name: "Ethereum", explorer: "https://etherscan.io" },
  { id: "solana", name: "Solana", explorer: "https://solscan.io" },
  { id: "base", name: "Base", explorer: "https://basescan.org" },
  { id: "bsc", name: "BNB Chain", explorer: "https://bscscan.com" },
  { id: "arbitrum", name: "Arbitrum", explorer: "https://arbiscan.io" },
  { id: "polygon_pos", name: "Polygon", explorer: "https://polygonscan.com" },
];

const find = (id: string) => CHAINS.find((c) => c.id === id);

/** Search can return chains outside the filter list, so fall back to a readable id. */
export const chainName = (id: string) =>
  find(id)?.name ?? id.replace(/[-_]/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function tokenUrl(network: string, address: string) {
  const c = find(network);
  return c?.explorer ? `${c.explorer}/token/${address}` : null;
}
export function txUrl(network: string, hash: string) {
  const c = find(network);
  return c?.explorer ? `${c.explorer}/tx/${hash}` : null;
}
export function walletUrl(network: string, address: string) {
  const c = find(network);
  if (!c?.explorer) return null;
  return `${c.explorer}/${network === "solana" ? "account" : "address"}/${address}`;
}
