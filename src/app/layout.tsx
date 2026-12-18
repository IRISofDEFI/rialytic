import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { Header } from "@/components/header";
import { Providers } from "@/components/providers";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  metadataBase: new URL("https://rialytic.vercel.app"),
  title: { default: "Rialytic: live token prices", template: "%s | Rialytic" },
  description: "See trending and new tokens across chains, with live charts, trades and warning signs.",
};
export const viewport: Viewport = { themeColor: "#101112" };

/** Runs before the page paints, so a saved light theme never flashes dark first. */
const THEME = `try{if(localStorage.getItem("rialytic-theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-bg font-sans text-sm">
        <Providers>
          <Header />
          <main className="flex flex-1 flex-col">{children}</main>
        </Providers>
        <footer className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line px-4 py-4 text-[13px] text-mute md:px-6">
          <span>
            Token data from{" "}
            <a className="text-sky hover:underline" href="https://www.geckoterminal.com" target="_blank" rel="noreferrer">
              GeckoTerminal
            </a>
          </span>
          <span>For information only, not financial advice</span>
          <a className="text-sky hover:underline md:ml-auto" href="https://github.com/IRISofDEFI/rialytic" target="_blank" rel="noreferrer">
            Code on GitHub
          </a>
        </footer>
      </body>
    </html>
  );
}
