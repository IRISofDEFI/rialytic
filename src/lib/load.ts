import { GECKO } from "./market.ts";

export class LoadError extends Error {
  status: number;
  constructor(status: number) {
    super(`Request failed with ${status}`);
    this.status = status;
  }
}

/** Browser side: our cached server first, then GeckoTerminal directly if the server is refused. */
export async function load(path: string, signal?: AbortSignal): Promise<unknown> {
  const timed = (ms: number) => (signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms));
  let status = 0;
  try {
    const res = await fetch(`/api/market/${path}`, { signal: timed(12000) });
    if (res.ok) return await res.json();
    status = res.status;
    if (status === 400 || status === 404) throw new LoadError(status);
  } catch (e) {
    if (signal?.aborted || (e instanceof LoadError && (e.status === 400 || e.status === 404))) throw e;
  }
  try {
    const res = await fetch(`${GECKO}/${path}`, { signal: timed(12000) });
    if (res.ok) return await res.json();
    status = res.status;
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  throw new LoadError(status);
}
