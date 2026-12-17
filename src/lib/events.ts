/** Turns Polymarket's public event list into small cards. Read only. */
export const POLYMARKET = "https://gamma-api.polymarket.com";

export const TOPICS = [
  { id: "all", name: "All", tag: null },
  { id: "sports", name: "Sports", tag: "sports" },
  { id: "crypto", name: "Crypto", tag: "crypto" },
  { id: "politics", name: "Politics", tag: "politics" },
  { id: "culture", name: "Culture", tag: "pop-culture" },
] as const;
export type Topic = (typeof TOPICS)[number]["id"];

export type EventCard = {
  id: string;
  title: string;
  url: string;
  image: string | null;
  endsAt: string | null;
  volume: number;
  options: { name: string; chance: number }[];
  more: number;
};
export type Suggestion = { question: string; endsAt: string; chance: number };

/* eslint-disable @typescript-eslint/no-explicit-any */
function list(v: unknown): string[] {
  try {
    const x = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
}
const open = (m: any) => m?.active === true && m.closed !== true;
const isYesNo = (m: any) => list(m.outcomes).join("/") === "Yes/No";

export function parseEvents(json: any, now: number): EventCard[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((e: any): EventCard[] => {
    const ends = Date.parse(e?.endDate);
    const markets = (Array.isArray(e?.markets) ? e.markets : []).filter(open);
    if (!e?.slug || !markets.length || (Number.isFinite(ends) && ends < now)) return [];

    // A match lists its main question first, with side bets after it.
    const main = markets.find((m: any) => !m.groupItemTitle);
    let options: EventCard["options"];
    if (main) {
      const prices = list(main.outcomePrices).map(Number);
      options = list(main.outcomes).map((name, i) => ({ name, chance: prices[i] ?? NaN }));
      // Keeps 37.5% and 62.5% from rounding to 38% and 63%.
      const [a, b] = options;
      if (a && b && options.length === 2) b.chance = 1 - Math.round(a.chance * 100) / 100;
    } else {
      options = markets
        .filter(isYesNo)
        .map((m: any) => ({ name: String(m.groupItemTitle).replace(/^↑ /, "Up to ").replace(/^↓ /, "Down to "), chance: Number(list(m.outcomePrices)[0] ?? NaN) }));
      // With one winner, show the favourites. Otherwise show the closest calls, which say more.
      options.sort((a, b) => (e.negRisk ? b.chance - a.chance : Math.abs(a.chance - 0.5) - Math.abs(b.chance - 0.5)));
    }
    options = options.filter((o) => Number.isFinite(o.chance) && o.chance >= 0 && o.chance <= 1);
    if (!options.length || (main && options.some((o) => o.chance > 0.985))) return []; // already decided
    const image = typeof e.icon === "string" && e.icon.startsWith("https://") ? e.icon : null;
    return [{
      id: String(e.id),
      title: String(e.title),
      url: `https://polymarket.com/event/${encodeURIComponent(e.slug)}`,
      image,
      endsAt: Number.isFinite(ends) ? new Date(ends).toISOString() : null,
      volume: Number(e.volume24hr) || 0,
      options: options.slice(0, 3),
      more: Math.max(0, options.length - 3),
    }];
  });
}

/** Open Yes or No questions that end soon and are not a foregone conclusion. */
export function parseSuggestions(json: any, now: number): Suggestion[] {
  if (!Array.isArray(json)) return [];
  const all = json.flatMap((e: any) => {
    const fits = (Array.isArray(e?.markets) ? e.markets : [])
      .filter((m: any) => open(m) && isYesNo(m))
      .map((m: any) => ({ question: String(m.question), endsAt: String(m.endDate), chance: Number(list(m.outcomePrices)[0]) }))
      .filter((s: Suggestion) => {
        const t = Date.parse(s.endsAt);
        return s.chance > 0.12 && s.chance < 0.88 && t > now + 6 * 3_600_000 && t < now + 45 * 86_400_000;
      })
      .sort((a: Suggestion, b: Suggestion) => Math.abs(a.chance - 0.5) - Math.abs(b.chance - 0.5));
    return fits.slice(0, 1); // one question per event keeps the list varied
  });
  return all.slice(0, 12);
}
