import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { toolHref, tools } from "@/lib/tools";
import { LogoMark } from "./logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_2fr]">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold">
            <LogoMark className="size-6" /> TextKit
          </div>
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" /> Free, private, and processed entirely in your browser.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
          <nav aria-label="Tools">
            <div className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">Tools</div>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {tools.map((t) => (
                <li key={t.slug}>
                  <Link href={toolHref(t.slug)} className="text-muted-foreground hover:text-foreground">
                    {t.heading}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Site">
            <div className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">Site</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link href="/tools/" className="hover:text-foreground">All tools</Link></li>
              <li><Link href="/faq/" className="hover:text-foreground">FAQ</Link></li>
              <li><Link href="/privacy/" className="hover:text-foreground">Privacy</Link></li>
              <li><a href="/sitemap.xml" className="hover:text-foreground">Sitemap</a></li>
              <li><a href="https://deadlymind.com/loadout" className="hover:text-foreground">More free tools</a></li>
              <li><a href="https://github.com/Deadlymind/textkit" className="hover:text-foreground">Source on GitHub</a></li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
