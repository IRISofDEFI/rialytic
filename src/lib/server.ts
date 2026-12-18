import "server-only";
import { unstable_cache } from "next/cache";
import { GECKO, checkPath } from "./market.ts";

class Refused extends Error {
  constructor(readonly status: number) {
    super(`GeckoTerminal answered ${status}`);
  }
}

/**
 * GeckoTerminal's free limit is only a few calls a minute, so every visitor shares these answers.
 * A failed refresh throws, which keeps the last good answer. Each answer carries the time it was
 * fetched, because an old answer must not be passed off as live.
 */
const caches = new Map<number, (path: string) => Promise<{ at: number; json: unknown }>>();
function cacheFor(ttl: number) {
  let read = caches.get(ttl);
  if (!read) {
    read = unstable_cache(
      async (path: string) => {
        const res = await fetch(`${GECKO}/${path}`, {
          headers: { accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Refused(res.status);
        return { at: Date.now(), json: await res.json() };
      },
      ["gecko", String(ttl)],
      { revalidate: ttl },
    );
    caches.set(ttl, read);
  }
  return read;
}

/** How old a kept answer may be before the browser is told to fetch its own. */
const maxAge = (ttl: number) => Math.max(10 * 60, ttl * 10) * 1000;

export async function fromGecko(request: string): Promise<{ status: number; ttl: number; json: unknown }> {
  const url = new URL(request, "http://local/");
  const ok = checkPath(decodeURIComponent(url.pathname.slice(1)), url.searchParams);
  if (!ok) return { status: 400, ttl: 0, json: null };
  try {
    const { at, json } = await cacheFor(ok.ttl)(ok.path);
    if (Date.now() - at > maxAge(ok.ttl)) return { status: 503, ttl: 0, json: null };
    return { status: 200, ttl: ok.ttl, json };
  } catch (e) {
    return { status: e instanceof Refused ? e.status : 504, ttl: 0, json: null };
  }
}

/** For pages: the answer, or null so the browser can try for itself. */
export const firstLoad = async (request: string) => (await fromGecko(request)).json;
