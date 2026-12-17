import { usd } from "@/lib/format";
import type { Topic } from "@/lib/events";
import { getEvents } from "@/lib/events-server";
import { Avatar } from "./bits";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const chance = (n: number) => (n > 0 && n < 0.01 ? "<1%" : n > 0.99 && n < 1 ? ">99%" : `${Math.round(n * 100)}%`);

export async function EventList({ topic }: { topic: Topic }) {
  const data = await getEvents(topic);
  if (!data) return <p className="py-10 text-center text-mute">Live events didn&apos;t load. Refresh the page to try again.</p>;
  if (!data.events.length) return <p className="py-10 text-center text-mute">No live events in this topic right now.</p>;
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
      {data.events.map((e) => (
        <li key={e.id} className="border-t border-line py-4">
          <div className="flex gap-3">
            <Avatar src={e.image} symbol={e.title} size={36} />
            <div className="min-w-0">
              <a href={e.url} target="_blank" rel="noreferrer" className="font-semibold leading-snug hover:text-sky">{e.title}</a>
              <p className="text-[13px] text-mute">{usd(e.volume)} traded today{e.endsAt && `, ends ${date(e.endsAt)}`}</p>
            </div>
          </div>
          <dl className="mt-3 space-y-1.5">
            {e.options.map((o) => (
              <div key={o.name} className="relative flex justify-between gap-4 overflow-hidden rounded-md bg-panel px-3 py-1.5">
                <i aria-hidden className="absolute inset-y-0 left-0 bg-brand/60" style={{ width: `${o.chance * 100}%` }} />
                <dt className="relative truncate">{o.name}</dt>
                <dd className="relative font-bold">{chance(o.chance)}</dd>
              </div>
            ))}
          </dl>
          {e.more > 0 && <p className="mt-1.5 text-[13px] text-mute">and {e.more} more</p>}
        </li>
      ))}
    </ul>
  );
}
