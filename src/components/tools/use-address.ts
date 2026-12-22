"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps one choice and the address (?mode=slug) in step, so a page can be bookmarked or shared. On
 * arrival the address decides, once whatever was stored has been read; after that it follows.
 */
export function useAddress(name: string, value: string, usual: string, apply: (value: string) => void, ready: boolean): void {
  const arrived = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const asked = url.searchParams.get(name);
    if (!arrived.current) {
      arrived.current = true;
      if (asked !== null && asked !== value) {
        apply(asked);
        return;
      }
    }
    if ((asked ?? usual) === value) return;
    url.searchParams.set(name, value);
    window.history.replaceState(null, "", url);
  }, [name, value, usual, apply, ready]);
}
