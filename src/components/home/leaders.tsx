"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Finding, FindingKind } from "@/lib/text/findings";
import s from "./proof.module.css";

interface Line {
  kind: FindingKind;
  from: number;
  to: number;
}

/** The lines a proof-reader draws from the margin to the place in the text. */
export function Leaders({ field, notes, findings, lit }: { field: RefObject<HTMLTextAreaElement | null>; notes: RefObject<HTMLUListElement | null>; findings: readonly Finding[]; lit: FindingKind | null }) {
  const canvas = useRef<SVGSVGElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  useEffect(() => {
    const paper = field.current?.closest<HTMLElement>("[data-sheet]");
    const list = notes.current;
    if (!paper) return;
    let frame = 0;
    const measure = () => {
      const area = canvas.current?.getBoundingClientRect();
      if (!area?.width || !list) return setLines([]);
      const sheet = paper.getBoundingClientRect();
      setLines(
        findings.flatMap(({ kind }) => {
          const mark = paper.querySelector(`[data-kinds~="${kind}"]`)?.getClientRects()[0];
          const note = list.querySelector(`[data-note="${kind}"]`)?.getBoundingClientRect();
          const at = mark ? mark.top + mark.height / 2 : Number.NaN;
          return note && at > sheet.top && at < sheet.bottom ? [{ kind, from: at - area.top, to: note.top + 16 - area.top }] : [];
        }),
      );
    };
    const plan = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    plan();
    void document.fonts.ready.then(plan);
    const watcher = new ResizeObserver(plan);
    watcher.observe(paper);
    if (list) watcher.observe(list);
    paper.addEventListener("scroll", plan, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      paper.removeEventListener("scroll", plan);
    };
  }, [field, notes, findings]);

  return (
    <svg ref={canvas} className={s.leaders} aria-hidden="true">
      {lines.map(({ kind, from, to }) => (
        <path key={kind} data-lit={kind === lit || undefined} d={`M0 ${from.toFixed(1)}C14 ${from.toFixed(1)} 18 ${to.toFixed(1)} 32 ${to.toFixed(1)}`} />
      ))}
    </svg>
  );
}
