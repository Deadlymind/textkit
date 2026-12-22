"use client";

import { ThemeProvider as Provider } from "next-themes";
import type { ReactNode } from "react";
import { setCurrentApp } from "@/kit/save";

// <Kit> says this as well, but it comes after the page. The "Send to…" menus of a page would be
// written once with this app among the others and once without, and React would start over.
setCurrentApp("textkit");

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <Provider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </Provider>
  );
}
