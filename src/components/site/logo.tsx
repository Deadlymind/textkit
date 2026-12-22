import Link from "next/link";
import { cn } from "@/lib/utils";

/** A capital T with a text cursor waiting after it. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="7" className="fill-brand" />
      <path d="M7.5 10.5h11M13 10.5V22" fill="none" className="stroke-brand-foreground" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="21.5" y="8" width="2.6" height="16.5" rx="1.3" className="fill-brand-foreground opacity-70" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link translate="no" href="/" className={cn("flex items-center gap-2 font-mono text-[15px] font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>
        Text<span className="text-brand">Kit</span>
      </span>
    </Link>
  );
}
