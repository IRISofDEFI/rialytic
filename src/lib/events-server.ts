import "server-only";
import { unstable_cache } from "next/cache";
import { parseEvents, parseSuggestions, POLYMARKET, TOPICS, type Topic } from "./events.ts";

/**
 * The raw answer can be several megabytes, so only the small cards are cached.
 * A failed request throws, which keeps the last good answer in the cache.
 */
const read = unstable_cache(
  async (topic: Topic) => {
    const tag = TOPICS.find((t) => t.id === topic)?.tag;
    const q = new URLSearchParams({ active: "true", closed: "false", archived: "false", order: "volume24hr", ascending: "false", limit: "36" });
    if (tag) q.set("tag_slug", tag);
    const res = await fetch(`${POLYMARKET}/events?${q}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Polymarket answered ${res.status}`);
    const json = await res.json();
    const now = Date.now();
    return { events: parseEvents(json, now).slice(0, 18), suggestions: parseSuggestions(json, now) };
  },
  ["polymarket-events"],
  { revalidate: 300 },
);

export async function getEvents(topic: Topic) {
  try {
    return await read(topic);
  } catch {
    return null;
  }
}
