"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MARKET } from "@/lib/onchain";
import { Search } from "./search";
import { ThemeToggle } from "./theme";
import { WalletButton } from "./wallet";

const LINKS = [
  { href: "/", label: "Tokens", on: (p: string) => p === "/" || p.startsWith("/token") },
  { href: "/predictions", label: "Predictions", on: (p: string) => p.startsWith("/predictions") },
  { href: "/watchlist", label: "Watchlist", on: (p: string) => p === "/watchlist" },
  ...(MARKET ? [{ href: "/bets", label: "My bets", on: (p: string) => p === "/bets" }] : []),
];

export function Header() {
  const path = usePathname();
  return (
    <header className="z-30 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-bg px-4 py-2.5 md:sticky md:top-0 md:px-6">
      <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
        <svg width="30" height="30" aria-hidden>
          <rect width="30" height="30" rx="7" fill="#154A69" />
          <path d="M9 6v18M21 6v18" stroke="#fff" strokeWidth="1.5" />
          <rect x="6" y="13" width="6" height="8" rx="1" fill="#fff" />
          <rect x="18" y="9" width="6" height="8" rx="1" fill="#fff" />
        </svg>
        Rialytic
      </Link>
      <nav aria-label="Main" className="order-last flex w-full overflow-x-auto rounded-lg bg-panel p-1 [scrollbar-width:none] md:order-none md:w-auto md:gap-1">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={l.on(path) ? "page" : undefined} className={`flex min-h-9 flex-1 items-center justify-center whitespace-nowrap rounded-md px-2.5 sm:px-3.5 ${l.on(path) ? "bg-brand text-white" : "text-mute hover:text-ink"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
      <Search />
      <div className="ml-auto flex items-center gap-2 sm:ml-0">
        <ThemeToggle />
        <WalletButton />
      </div>
    </header>
  );
}
