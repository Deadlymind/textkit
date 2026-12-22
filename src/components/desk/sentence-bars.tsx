"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { plural, rtl, t } from "@/i18n";
import { number } from "@/lib/presentation";
import s from "./sentence-bars.module.css";

export interface Bar {
  /** The sentences it stands for, counted from 0. More than one in a long text. */
  first: number;
  last: number;
  /** Words of the longest of them. */
  words: number;
}

/**
 * Every sentence as a bar as tall as it is long. One finger, the mouse or the arrow keys run along
 * them. `hover` follows the mouse without a click.
 */
export function SentenceBars({ bars, at, limit, showLimit, hover, onPick, className = "" }: {
  bars: readonly Bar[];
  at: number;
  /** Sentences with more words than this stand out. */
  limit: number;
  showLimit?: boolean;
  hover?: boolean;
  onPick: (at: number) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const highest = Math.max(1, ...bars.map((bar) => bar.words));
  const top = showLimit ? Math.max(highest, limit * 1.12) : highest;
  const bar = bars[at];

  const under = (event: PointerEvent) => {
    const frame = box.current?.getBoundingClientRect();
    if (!frame?.width) return;
    const share = (event.clientX - frame.left) / frame.width;
    const index = Math.floor((rtl() ? 1 - share : share) * bars.length);
    const next = Math.max(0, Math.min(bars.length - 1, index));
    if (next !== at) onPick(next);
  };
  const press = (event: KeyboardEvent) => {
    const forth = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    const to = { [forth]: at + 1, ArrowUp: at + 1, [back]: at - 1, ArrowDown: at - 1, Home: 0, End: bars.length - 1, PageUp: at + 5, PageDown: at - 5 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onPick(Math.max(0, Math.min(bars.length - 1, to)));
  };
  return (
    <div
      ref={box}
      className={`${s.bars} ${className}`}
      role="slider"
      tabIndex={0}
      aria-label={t("Sentences by length")}
      aria-valuemin={1}
      aria-valuemax={bars.length}
      aria-valuenow={at + 1}
      aria-valuetext={
        !bar
          ? undefined
          : bar.first === bar.last
            ? plural(bar.words, "Sentence {n}: {count} word", "Sentence {n}: {count} words", { n: bar.first + 1 })
            : plural(bar.words, "Sentences {n} to {m}: up to {count} word", "Sentences {n} to {m}: up to {count} words", { n: bar.first + 1, m: bar.last + 1 })
      }
      onKeyDown={press}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        under(event);
      }}
      onPointerMove={(event) => {
        if (event.buttons & 1 || (hover && event.pointerType === "mouse")) under(event);
      }}
    >
      {bars.map((one, index) => (
        <span key={one.first} data-at={index === at || undefined} data-long={one.words > limit || undefined}>
          <i style={{ blockSize: `${Math.max(2, (one.words / top) * 100)}%` }} />
        </span>
      ))}
      {showLimit ? (
        <span className={s.limit} aria-hidden="true" style={{ insetBlockEnd: `${(limit / top) * 100}%` }}>
          <span>{number(limit)}</span>
        </span>
      ) : null}
    </div>
  );
}
