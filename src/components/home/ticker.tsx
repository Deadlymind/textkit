"use client";

import { useEffect, useRef, useState } from "react";
import { number } from "@/lib/presentation";
import { useLocale } from "@/use-locale";

/** A number that counts to its next value instead of jumping there. */
export function Ticker({ value }: { value: number }) {
  useLocale();
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    const first = last.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const share = calm ? 1 : Math.min(1, (now - start) / 320);
      last.current = Math.round(first + (value - first) * (1 - (1 - share) ** 3));
      setShown(last.current);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{number(shown)}</span>
      <span className="sr">{number(value)}</span>
    </>
  );
}
