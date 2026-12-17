import "server-only";
import { GECKO, checkPath } from "./market.ts";

/**
 * One shared, cached door to GeckoTerminal. Its free limit is only a few calls a minute, so
 * every visitor shares these answers. Next keeps the last good answer when a refresh fails.
 */
export async function fromGecko(request: string): Promise<{ status: number; ttl: number; json: unknown }> {
  const url = new URL(request, "http://local/");
  const ok = checkPath(decodeURIComponent(url.pathname.slice(1)), url.searchParams);
  if (!ok) return { status: 400, ttl: 0, json: null };
  try {
    const res = await fetch(`${GECKO}/${ok.path}`, {
      headers: { accept: "application/json" },
      next: { revalidate: ok.ttl },
      signal: AbortSignal.timeout(8000),
    });
    return { status: res.status, ttl: ok.ttl, json: res.ok ? await res.json() : null };
  } catch {
    return { status: 504, ttl: 0, json: null };
  }
}

/** For pages: the answer, or null so the browser can try for itself. */
export const firstLoad = async (request: string) => (await fromGecko(request)).json;
