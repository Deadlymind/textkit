"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function Reader({ name, onValue }: { name: string; onValue: (value: string) => void }) {
  const value = useSearchParams().get(name);
  useEffect(() => {
    if (value) onValue(value);
  }, [value, onValue]);
  return null;
}

/**
 * Reads one query-string value (for example ?mode=slug) after the page has loaded and reports
 * it. Kept in its own Suspense boundary so the rest of the tool is still part of the static HTML.
 */
export function UrlParam(props: { name: string; onValue: (value: string) => void }) {
  return (
    <Suspense fallback={null}>
      <Reader {...props} />
    </Suspense>
  );
}

/** Reflect the current choice in the address bar so the page can be bookmarked or shared. */
export function writeUrlParam(name: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(name, value);
  window.history.replaceState(null, "", url);
}
