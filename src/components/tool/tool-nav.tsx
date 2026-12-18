"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { toolHref, tools } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { ToolIcon } from "./tool-icon";

/** Tabs for moving between tools. The working text is shared, so it comes along. */
export function ToolNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Tools" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-xl border bg-muted/50 p-1 sm:w-auto sm:flex-wrap">
        {tools.map((tool) => {
          const href = toolHref(tool.slug);
          const active = pathname === href || pathname === href.slice(0, -1);
          return (
            <li key={tool.slug}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-background text-foreground shadow-sm dark:bg-input/60",
                )}
              >
                <ToolIcon slug={tool.slug} className={cn("size-3.5", active && "text-brand")} />
                {tool.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
