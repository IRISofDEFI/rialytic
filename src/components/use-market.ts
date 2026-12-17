"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Abi, Address, Hash } from "viem";
import { useConnection } from "wagmi";
import { getBalance, getBlock, readContract, simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { marketAbi, tokenAbi } from "@/lib/abi";
import { errorText, feedAbi, MARKET, revertName, TOKEN, type Market } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";

const chainId = chain.id;

/** The newest 100 markets, with the connected wallet's bets, and the chain's own clock. */
export function useMarkets() {
  const { address } = useConnection();
  return useQuery({
    queryKey: ["chain", "markets", address],
    enabled: !!MARKET,
    refetchInterval: 15_000,
    placeholderData: (old) => old,
    queryFn: async () => {
      const on = { address: MARKET!, abi: marketAbi, chainId } as const;
      const [count, owner, block] = await Promise.all([
        readContract(wagmi, { ...on, functionName: "marketCount" }),
        readContract(wagmi, { ...on, functionName: "owner" }),
        getBlock(wagmi, { chainId }),
      ]);
      const from = count > 100n ? count - 100n : 0n;
      const raw = count ? await readContract(wagmi, { ...on, functionName: "getMarkets", args: [from, 100n] }) : [];
      const stakes = await Promise.all(
        raw.map((_, i) => (address ? readContract(wagmi, { ...on, functionName: "getStake", args: [from + BigInt(i), address] }) : null)),
      );
      const markets: Market[] = raw.map((m, i) => ({
        ...m,
        id: Number(from) + i,
        stake: stakes[i]?.[0] ?? null,
        claimable: stakes[i]?.[1] ?? 0n,
      }));
      // The contract goes by the chain's clock, so a wrong device clock must not matter.
      return { markets, owner, skew: Number(block.timestamp) - Date.now() / 1000 };
    },
  });
}

export function useWalletFunds() {
  const { address } = useConnection();
  return useQuery({
    queryKey: ["chain", "funds", address],
    enabled: !!TOKEN && !!address,
    refetchInterval: 20_000,
    queryFn: async () => {
      const on = { address: TOKEN!, abi: tokenAbi, chainId } as const;
      const [balance, nextClaim, gas] = await Promise.all([
        readContract(wagmi, { ...on, functionName: "balanceOf", args: [address!] }),
        readContract(wagmi, { ...on, functionName: "nextClaimAt", args: [address!] }),
        getBalance(wagmi, { address: address!, chainId }),
      ]);
      return { balance, nextClaim: Number(nextClaim), gas: gas.value };
    },
  });
}

export function useFeedPrice(feed: Address | null) {
  return useQuery({
    queryKey: ["feed", feed],
    enabled: !!feed,
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await readContract(wagmi, { address: feed!, abi: feedAbi, functionName: "latestRoundData", chainId });
      return { price: r[1], updatedAt: Number(r[3]) };
    },
  });
}

export type Step = { label: string; address: Address; abi: Abi; functionName: string; args?: readonly unknown[]; afterApproval?: boolean };
type State = { busy: string | null; error: string | null; done: string | null; hash: Hash | null };
const IDLE: State = { busy: null, error: null, done: null, hash: null };

/** Runs wallet steps in order. Each is tried against the chain first, so a doomed one costs nothing. */
export function useSteps() {
  const { address } = useConnection();
  const queries = useQueryClient();
  const [state, setState] = useState<State>(IDLE);

  async function run(prepare: () => Promise<Step[]> | Step[], done: string): Promise<boolean> {
    if (state.busy || !address) return false;
    setState({ ...IDLE, busy: "Getting ready…" });
    let hash: Hash | null = null;
    try {
      const steps = await prepare();
      for (const [i, s] of steps.entries()) {
        const n = steps.length > 1 ? `Step ${i + 1} of ${steps.length}: ` : "";
        setState({ ...IDLE, busy: `${n}${s.label}. Check your wallet…` });
        const call = { address: s.address, abi: s.abi, functionName: s.functionName, args: s.args, account: address, chainId };
        for (let tries = 0; ; tries++) {
          try {
            await simulateContract(wagmi, call);
            break;
          } catch (e) {
            // Public nodes can lag a moment behind the approval that was just confirmed.
            if (!s.afterApproval || tries >= 6 || revertName(e) !== "ERC20InsufficientAllowance") throw e;
            await new Promise((r) => setTimeout(r, 1500));
          }
        }
        hash = await writeContract(wagmi, call);
        setState({ ...IDLE, busy: `${n}Waiting for Base to confirm…`, hash });
        const receipt = await waitForTransactionReceipt(wagmi, { hash, chainId });
        if (receipt.status !== "success") throw new Error("Transaction failed");
      }
      setState({ ...IDLE, done, hash });
      void queries.invalidateQueries({ queryKey: ["chain"] });
      setTimeout(() => void queries.invalidateQueries({ queryKey: ["chain"] }), 4000);
      return true;
    } catch (e) {
      setState({ ...IDLE, error: errorText(e), hash });
      return false;
    }
  }
  return { ...state, run, clear: () => setState(IDLE) };
}
