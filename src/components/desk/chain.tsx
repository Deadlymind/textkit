"use client";

import { ArrowLeft, ArrowRight, CircleSlash, SlidersHorizontal, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Menu } from "@/components/ui/menu";
import { rtl, t } from "@/i18n";
import { useCommands } from "@/kit";
import { describeStep } from "@/lib/describe";
import type { Stage, Step } from "@/lib/text/steps";
import { homeOfStep, toolHref } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./chain.module.css";
import { useDesk } from "./desk";

/** A long name may part after its stroke: "Groß-/Kleinschreibung". */
const parted = (name: string): ReactNode[] => name.split("/").flatMap((part, i) => (i ? ["/", <wbr key={part} />, part] : [part]));

/** A step in words: what it is, and what it does. */
export function StepWords({ step, note }: { step: Step; note?: ReactNode }) {
  useLocale();
  const { name, detail, own } = describeStep(step);
  return (
    <span className={s.words}>
      <strong>{parted(name)}</strong>
      <small data-user-content={own || undefined} dir={own ? "auto" : undefined}>
        {note ?? detail}
      </small>
    </span>
  );
}

function Chip({ step, stage, index, count }: { step: Step; stage?: Stage; index: number; count: number }) {
  const desk = useDesk();
  const router = useRouter();
  const { name, detail } = describeStep(step);
  const note = stage?.error ? t("This pattern does not work") : step.off ? t("switched off") : undefined;
  const open = () => {
    desk.edit(step.id);
    const home = toolHref(homeOfStep[step.tool]);
    if (window.location.pathname !== home) router.push(home);
  };
  return (
    <Menu kind="chip" caret={false} className={s.chip} name={t("Step {n}: {name}, {detail}", { n: index + 1, name, detail: note ?? detail })} label={<StepWords step={step} note={note} />}>
      {(close) => (
        <>
          <button
            type="button"
            onClick={() => {
              close();
              open();
            }}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            {t("Change its options")}
          </button>
          <button type="button" disabled={index === 0} onClick={() => desk.move(step.id, -1)}>
            <ArrowLeft size={18} aria-hidden="true" className={s.turn} />
            {t("Move it earlier")}
          </button>
          <button type="button" disabled={index === count - 1} onClick={() => desk.move(step.id, 1)}>
            <ArrowRight size={18} aria-hidden="true" className={s.turn} />
            {t("Move it later")}
          </button>
          <button type="button" onClick={() => desk.toggle(step.id)}>
            {step.off ? <Undo2 size={18} aria-hidden="true" /> : <CircleSlash size={18} aria-hidden="true" />}
            {step.off ? t("Switch it on again") : t("Switch it off")}
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              desk.remove(step.id);
            }}
          >
            <X size={18} aria-hidden="true" />
            {t("Take it out")}
          </button>
        </>
      )}
    </Menu>
  );
}

/**
 * The way a text has gone, as a row of steps that can be changed, moved, switched off and taken out.
 * `open` is the step whose options are on the page right now.
 */
export function Chain({ stages, vertical, open, children }: { stages: readonly Stage[]; vertical?: boolean; open?: string | null; children?: ReactNode }) {
  useLocale();
  const desk = useDesk();
  const list = useRef<HTMLOListElement>(null);
  const { steps } = desk.state;
  // Only listed: the keys belong to the step that has the focus, see `press`.
  useCommands([
    { id: "step-out", title: t("Take out the step you are on"), group: t("Steps"), keys: "delete", when: steps.length > 0 },
    { id: "step-move", title: t("Move the step you are on"), group: t("Steps"), keys: ["alt+left", "alt+right"], when: steps.length > 1 },
  ]);

  // On a phone the steps stand in one row that scrolls: the one at work should be in sight.
  useEffect(() => {
    const row = list.current;
    const here = row?.querySelector(":scope > [data-open]") ?? row?.lastElementChild;
    if (!row || !here || !steps.length || row.scrollWidth <= row.clientWidth) return;
    const [frame, box] = [row.getBoundingClientRect(), here.getBoundingClientRect()];
    row.scrollLeft += rtl() ? box.right - frame.right + 16 : box.left - frame.left - 16;
  }, [steps, open]);

  const press = (event: KeyboardEvent<HTMLLIElement>, step: Step, index: number) => {
    // Only on the chip itself, not in its open menu.
    if (!(event.target instanceof HTMLElement) || event.target.parentElement !== event.currentTarget || event.target.matches("[popover]")) return;
    const back = event.key === "ArrowUp" || event.key === (rtl() ? "ArrowRight" : "ArrowLeft");
    const forth = event.key === "ArrowDown" || event.key === (rtl() ? "ArrowLeft" : "ArrowRight");
    const focus = (at: number) => setTimeout(() => list.current?.querySelectorAll<HTMLElement>(":scope > li > button")[at]?.focus(), 0);
    if (event.key === "Delete" || event.key === "Backspace") {
      desk.remove(step.id);
      focus(Math.max(0, Math.min(index, steps.length - 2)));
    } else if (event.altKey && (back || forth)) {
      desk.move(step.id, back ? -1 : 1);
      focus(Math.max(0, Math.min(steps.length - 1, index + (back ? -1 : 1))));
    } else return;
    event.preventDefault();
  };

  return (
    <ol ref={list} className={s.chain} data-vertical={vertical || undefined} aria-label={t("Steps")}>
      {steps.map((step, index) => (
        <li key={step.id} data-off={step.off || undefined} data-wrong={stages[index]?.error ? true : undefined} data-open={open === step.id || undefined} onKeyDown={(event) => press(event, step, index)}>
          <Chip step={step} stage={stages[index]} index={index} count={steps.length} />
        </li>
      ))}
      {children}
    </ol>
  );
}
