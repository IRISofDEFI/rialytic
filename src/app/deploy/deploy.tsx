"use client";
import { useState } from "react";
import type { Address, Hash, TransactionReceipt } from "viem";
import { useConnection } from "wagmi";
import { deployContract, waitForTransactionReceipt } from "wagmi/actions";
import { WalletButton } from "@/components/wallet";
import { marketAbi, tokenAbi } from "@/lib/abi";
import { marketBytecode, tokenBytecode } from "@/lib/bytecode";
import { errorText } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";

/** Deploys from the connected wallet, so its private key never leaves the wallet. */
export function Deploy() {
  const { address, chainId } = useConnection();
  const [token, setToken] = useState<Address | null>(null);
  const [market, setMarket] = useState<Address | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function made(hash: Hash): Promise<Address> {
    setNote("Waiting for Base to confirm…");
    const r: TransactionReceipt = await waitForTransactionReceipt(wagmi, { hash, chainId: chain.id });
    if (r.status !== "success" || !r.contractAddress) throw new Error("Deployment failed");
    return r.contractAddress;
  }
  async function go() {
    setBusy(true);
    try {
      let t = token; // kept, so a retry after a cancelled second step doesn't deploy it twice
      if (!t) {
        setNote("Step 1 of 2: confirm the test token in your wallet.");
        t = await made(await deployContract(wagmi, { abi: tokenAbi, bytecode: tokenBytecode, chainId: chain.id }));
        setToken(t);
      }
      setNote("Step 2 of 2: confirm the prediction market in your wallet.");
      setMarket(await made(await deployContract(wagmi, { abi: marketAbi, bytecode: marketBytecode, args: [t, address!], chainId: chain.id })));
      setNote("Done. Copy both addresses and send them to Claude.");
    } catch (e) {
      setNote(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold">Put the contracts on Base Sepolia</h1>
      <p className="mb-5 mt-2 text-mute">Your wallet will ask you to confirm twice. It costs only test ETH, and the connected wallet becomes the owner.</p>
      {!address || chainId !== chain.id ? <WalletButton wide /> : !market && (
        <button type="button" disabled={busy} onClick={go} className="min-h-12 w-full rounded-lg bg-brand font-semibold hover:bg-brand-up disabled:opacity-60">{token ? "Continue with step 2" : "Start"}</button>
      )}
      <p role="status" className="mt-4">{note}</p>
      <dl className="mt-4 space-y-3 break-all">
        {token && <div><dt className="text-mute">Test token</dt><dd id="token">{token}</dd></div>}
        {market && <div><dt className="text-mute">Prediction market</dt><dd id="market">{market}</dd></div>}
      </dl>
    </div>
  );
}
