"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "./search";

const LINKS = [
  { href: "/", label: "Tokens", on: (p: string) => p === "/" || p.startsWith("/token") },
  { href: "/watchlist", label: "Watchlist", on: (p: string) => p === "/watchlist" },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-bg px-4 py-2.5 md:px-6">
      <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
        <svg width="30" height="30" aria-hidden>
          <rect width="30" height="30" rx="7" fill="#154A69" />
          <path d="M9 6v18M21 6v18" stroke="#fff" strokeWidth="1.5" />
          <rect x="6" y="13" width="6" height="8" rx="1" fill="#fff" />
          <rect x="18" y="9" width="6" height="8" rx="1" fill="#fff" />
        </svg>
        Rialytic
      </Link>
      <nav aria-label="Main" className="ml-auto flex gap-1 rounded-lg bg-panel p-1 sm:ml-0">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={l.on(path) ? "page" : undefined} className={`flex min-h-9 items-center rounded-md px-3.5 ${l.on(path) ? "bg-brand text-white" : "text-mute hover:text-ink"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
      <Search />
    </header>
  );
}
