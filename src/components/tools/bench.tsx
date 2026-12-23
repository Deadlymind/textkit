"use client";

import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { t } from "@/i18n";
import { glide } from "@/lib/motion";
import { useLocale } from "@/use-locale";
import s from "./bench.module.css";

export interface PaneSpec {
  id: string;
  /** The heading above the sheet; on phones the tab. */
  name: string;
  /** A few words beside the heading, such as the number of words. */
  note?: ReactNode;
  /** The result in a few words. Phones show it beside the text, because the result itself is behind another tab. */
  answer?: ReactNode;
  /** More controls on the right of the heading. */
  extra?: ReactNode;
  body: ReactNode;
  /** Buttons under the sheet. */
  strip?: ReactNode;
  /** Grow with the content instead of scrolling inside. */
  natural?: boolean;
}

type Layout = "step" | "compare" | "make";

function Pane({ pane, place, shown, answer }: { pane: PaneSpec; place: "text" | "other" | "result"; shown: boolean; answer?: ReactNode }) {
  return (
    <section className={s.pane} data-place={place} data-shown={shown || undefined} aria-label={pane.name}>
      <header className={s.head}>
        <h2>{pane.name}</h2>
        {pane.note ? (
          <p className={s.note} aria-live="polite">
            {pane.note}
          </p>
        ) : null}
        {answer ? (
          <p className={s.answer} aria-live="polite">
            {answer}
          </p>
        ) : null}
        {pane.extra ? <div className={s.extra}>{pane.extra}</div> : null}
      </header>
      <div className={s.slot} data-natural={pane.natural || undefined}>
        <div className={s.track}>{pane.body}</div>
      </div>
      {pane.strip ? <div className={s.strip}>{pane.strip}</div> : null}
    </section>
  );
}

/**
 * Sheets that lie side by side begin on one line and end on one. Where long words send a part of one
 * head or one row of buttons into a second line, those beside it grow along. What comes back belongs
 * on the table around them.
 */
function useLevelSheets(language: string): RefObject<HTMLDivElement | null> {
  const table = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const around = table.current;
    if (!around) return;
    const all = (...names: string[]) => names.flatMap((name) => [...around.getElementsByClassName(name)]).filter((one) => one instanceof HTMLElement);
    const heads = all(s.head, s.optionsHead);
    const feet = all(s.strip, s.actions);
    const level = () => {
      const rows = new Map<string, HTMLElement[]>();
      for (const one of [...heads, ...feet]) {
        one.style.minHeight = "";
        delete one.dataset.tall;
        const box = one.parentElement?.getBoundingClientRect();
        const row = heads.includes(one) ? `from ${Math.round(box?.top ?? 0)}` : `to ${Math.round(box?.bottom ?? 0)}`;
        rows.set(row, [...(rows.get(row) ?? []), one]);
      }
      // A phone shows one sheet at a time.
      if (window.matchMedia("(max-width: 760px)").matches) return;
      for (const row of rows.values()) {
        const same = new Set(row.map((one) => one.offsetHeight)).size < 2;
        if (same) continue;
        for (const one of row) one.dataset.tall = "";
        const most = Math.max(...row.map((one) => one.offsetHeight));
        // The highest one stays free, so that it is noticed when it needs less again.
        for (const one of row) if (one.offsetHeight < most) one.style.minHeight = `${most}px`;
      }
    };
    level();
    let next = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(next);
      next = requestAnimationFrame(level);
    });
    for (const one of [...heads, ...feet]) observer.observe(one);
    return () => {
      cancelAnimationFrame(next);
      observer.disconnect();
    };
  }, [language]);
  return table;
}

/**
 * The table every tool works at: the text, what to do with it, the result. On a phone the sheets
 * become tabs, the options come up from below and the export stays at the bottom edge.
 */
export function Bench({ sheets = [], result, options, optionsName, actions, below, layout = "step", side: chosenSide, onSide }: {
  /** The text to work on, and a second one for tools that compare. */
  sheets?: readonly PaneSpec[];
  result: PaneSpec;
  options: ReactNode;
  optionsName: string;
  /** Copy, download, continue: always at the same place, below the result. */
  actions: ReactNode;
  /** More about the result, over the whole width. */
  below?: ReactNode;
  /** step: text and result side by side. compare: two texts above the result. make: a result only. */
  layout?: Layout;
  /** Which sheet phones show, for a tool that has to turn to one itself. */
  side?: string;
  onSide?: (id: string) => void;
}) {
  const table = useLevelSheets(useLocale());
  const id = useId();
  const [ownSide, setOwnSide] = useState(sheets[0]?.id ?? result.id);
  const side = chosenSide ?? ownSide;
  const setSide = onSide ?? setOwnSide;
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  };
  const tabs = sheets.length ? [...sheets, result] : [];
  return (
    <div ref={table} className={s.bench} data-layout={layout} data-open={open || undefined} data-desk-part="" data-bench="">
      {tabs.length ? (
        <div className={s.tabs} role="group" aria-label={t("Show")}>
          {tabs.map((pane) => (
            <button key={pane.id} type="button" aria-pressed={side === pane.id} onClick={() => setSide(pane.id)}>
              <span>{pane.name}</span>
            </button>
          ))}
        </div>
      ) : null}
      {sheets.map((pane, index) => (
        <Pane key={pane.id} pane={pane} place={index ? "other" : "text"} shown={side === pane.id} answer={result.answer} />
      ))}
      <section
        ref={drawer}
        id={`${id}-options`}
        className={s.options}
        aria-label={optionsName}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          close();
        }}
      >
        <header className={s.optionsHead}>
          <h2>{optionsName}</h2>
          <button type="button" className={s.close} aria-label={t("Close the options")} onClick={close}>
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        {options}
      </section>
      <div className={s.out}>
        <Pane pane={result} place="result" shown={!sheets.length || side === result.id} />
        <div className={s.actions}>
          <button
            ref={toggle}
            type="button"
            className={s.toggle}
            aria-expanded={open}
            aria-controls={`${id}-options`}
            onClick={() => {
              if (open) return setOpen(false);
              // The result moves up into the room above the options, so every change shows at once.
              setSide(result.id);
              setOpen(true);
              setTimeout(() => {
                drawer.current?.querySelector<HTMLElement>("div button, input, select")?.focus({ preventScroll: true });
                table.current?.scrollIntoView({ block: "start", behavior: glide() });
              }, 0);
            }}
          >
            <span>{t("Options")}</span>
          </button>
          {actions}
        </div>
      </div>
      {below ? (
        <div className={s.below} data-shown={side === result.id || undefined}>
          {below}
        </div>
      ) : null}
    </div>
  );
}
