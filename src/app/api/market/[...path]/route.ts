import { fromGecko } from "@/lib/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const { status, ttl, json } = await fromGecko(url.pathname.replace("/api/market/", "") + url.search);
  if (status !== 200) {
    return Response.json({ error: "Market data is not available right now." }, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return Response.json(json, {
    headers: { "Cache-Control": `public, max-age=10, s-maxage=${ttl}, stale-while-revalidate=${ttl * 5}` },
  });
}
