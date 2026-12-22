"use client";

import { X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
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
  /** More controls on the right of the heading. */
  extra?: ReactNode;
  body: ReactNode;
  /** Buttons under the sheet. */
  strip?: ReactNode;
  /** Grow with the content instead of scrolling inside. */
  natural?: boolean;
}

type Layout = "step" | "compare" | "make";

function Pane({ pane, place, shown }: { pane: PaneSpec; place: "text" | "other" | "result"; shown: boolean }) {
  return (
    <section className={s.pane} data-place={place} data-shown={shown || undefined} aria-label={pane.name}>
      <header className={s.head}>
        <h2>{pane.name}</h2>
        {pane.note ? (
          <p className={s.note} aria-live="polite">
            {pane.note}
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
  useLocale();
  const id = useId();
  const [ownSide, setOwnSide] = useState(sheets[0]?.id ?? result.id);
  const side = chosenSide ?? ownSide;
  const setSide = onSide ?? setOwnSide;
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const table = useRef<HTMLDivElement>(null);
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
        <Pane key={pane.id} pane={pane} place={index ? "other" : "text"} shown={side === pane.id} />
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
