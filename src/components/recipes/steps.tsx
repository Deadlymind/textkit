"use client";

import { ArrowDown, ArrowUp, ListPlus, X } from "lucide-react";
import { useId } from "react";
import { StepWords } from "@/components/desk/chain";
import { StepPanel } from "@/components/options/panel";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { t } from "@/i18n";
import { describeStep } from "@/lib/describe";
import { newId } from "@/lib/shelf";
import { defaultStepOptions, stepTools, type Stage, type Step, type StepTool } from "@/lib/text/steps";
import s from "./recipes.module.css";

export const fresh = (tool: StepTool): Step => ({ id: newId(), tool, options: defaultStepOptions[tool] }) as Step;

function EditableStep({ step, index, count, stage, open, onOpen, onChange, onMove, onRemove }: {
  step: Step;
  index: number;
  count: number;
  stage?: Stage;
  open: boolean;
  onOpen: () => void;
  onChange: (options: object) => void;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const { name } = describeStep(step);
  return (
    <li data-open={open || undefined}>
      <div className={s.stepHead}>
        <button type="button" className={s.stepName} aria-expanded={open} aria-controls={id} onClick={onOpen}>
          <StepWords step={step} note={stage?.error ? t("This pattern does not work") : undefined} />
        </button>
        <Button kind="quiet" icon={ArrowUp} bare disabled={index === 0} aria-label={t("Move {step} up", { step: name })} title={t("Move it earlier")} onClick={() => onMove(-1)}>
          {t("Move it earlier")}
        </Button>
        <Button kind="quiet" icon={ArrowDown} bare disabled={index === count - 1} aria-label={t("Move {step} down", { step: name })} title={t("Move it later")} onClick={() => onMove(1)}>
          {t("Move it later")}
        </Button>
        <Button kind="quiet" icon={X} bare aria-label={t("Take out {step}", { step: name })} title={t("Take it out")} onClick={onRemove}>
          {t("Take it out")}
        </Button>
      </div>
      <div id={id} className={s.stepOptions} hidden={!open}>
        {open ? <StepPanel step={step} onChange={onChange} /> : null}
      </div>
    </li>
  );
}

/** The steps of a recipe: to read for the ones that come with the app, to change for one's own. */
export function RecipeSteps({ steps, stages, open, onOpen, onSteps }: {
  steps: readonly Step[];
  stages: readonly Stage[];
  /** The step whose options are shown. */
  open: string | null;
  onOpen: (id: string | null) => void;
  /** Without it the steps can only be read. The label joins a burst of changes to one undo. */
  onSteps?: (steps: Step[], label?: string) => void;
}) {
  if (!onSteps) {
    return (
      <ol className={s.steps}>
        {steps.map((step) => (
          <li key={step.id}>
            <span className={s.stepName}>
              <StepWords step={step} />
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <>
      {steps.length ? (
        <ol className={s.steps}>
          {steps.map((step, index) => (
            <EditableStep
              key={step.id}
              step={step}
              index={index}
              count={steps.length}
              stage={stages.find((stage) => stage.id === step.id)}
              open={open === step.id}
              onOpen={() => onOpen(open === step.id ? null : step.id)}
              onChange={(options) =>
                onSteps(
                  steps.map((one) => (one.id === step.id ? ({ ...one, options: { ...one.options, ...options } } as Step) : one)),
                  `${step.id}:${Object.keys(options).join()}`,
                )
              }
              onMove={(by) => {
                const next = [...steps];
                [next[index], next[index + by]] = [next[index + by], next[index]];
                onSteps(next);
              }}
              onRemove={() => onSteps(steps.filter((one) => one.id !== step.id))}
            />
          ))}
        </ol>
      ) : (
        <p className={s.empty}>{t("This recipe has no steps yet. Add the first one, or make a chain with the tools and choose “Save as recipe” there.")}</p>
      )}
      <Menu label={t("Add a step")} icon={ListPlus} className={s.add}>
        {(close) =>
          stepTools.map((tool) => (
            <button
              key={tool}
              type="button"
              onClick={() => {
                close();
                const step = fresh(tool);
                onSteps([...steps, step]);
                onOpen(step.id);
              }}
            >
              {describeStep(fresh(tool)).name}
            </button>
          ))
        }
      </Menu>
    </>
  );
}
