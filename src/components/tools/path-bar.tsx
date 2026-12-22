"use client";

import { BookmarkPlus, BookOpen, Check, Plus, Redo2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Chain, StepWords } from "@/components/desk/chain";
import { useDesk } from "@/components/desk/desk";
import { SaveDialog } from "@/components/desk/save-recipe";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { t } from "@/i18n";
import { toast, useCommands } from "@/kit";
import { readyRecipes } from "@/lib/ready-recipes";
import { newId, useShelf } from "@/lib/shelf";
import { doesNothing, type Stage, type Step } from "@/lib/text/steps";
import { useLocale } from "@/use-locale";
import s from "./path-bar.module.css";

/** The recipes of the visitor and the ones that come with the app, to put at the end of the chain. */
function RecipeMenu({ onRun, onSave }: { onRun: (name: string, steps: readonly Step[]) => void; onSave?: () => void }) {
  const { recipes } = useShelf();
  return (
    <Menu kind="quiet" label={t("Recipes")} icon={BookOpen}>
      {(close) => {
        const run = (name: string, steps: readonly Step[]) => {
          close();
          onRun(name, steps);
        };
        return (
          <>
            {onSave ? (
              // On a phone there is no room for the button beside the menu.
              <button
                type="button"
                className={s.saveHere}
                onClick={() => {
                  close();
                  onSave();
                }}
              >
                <BookmarkPlus size={18} aria-hidden="true" />
                {t("Save as recipe")}
              </button>
            ) : null}
            <p>{t("Put the steps of a recipe at the end of the chain.")}</p>
            {recipes.map((recipe) => (
              <button key={recipe.id} type="button" data-user-content="" onClick={() => run(recipe.name, recipe.steps)}>
                {recipe.name}
              </button>
            ))}
            {readyRecipes.map((recipe) => (
              <button key={recipe.id} type="button" onClick={() => run(t(recipe.name), recipe.steps)}>
                {t(recipe.name)}
              </button>
            ))}
            <hr />
            <Link href="/recipes/">{t("All recipes, and many files at once")}</Link>
          </>
        );
      }}
    </Menu>
  );
}

/**
 * The way the text has gone so far, and the step that is being tried out right now. The live step
 * belongs to the chain only once somebody keeps it or continues with another tool.
 */
export function PathBar({ base, stages, live, editing = false, onKeep, instead }: {
  base: string;
  stages: readonly Stage[];
  /** The step that the options on the page describe. */
  live?: Step | null;
  /** True when that step is part of the chain already. */
  editing?: boolean;
  onKeep?: () => void;
  /** Said in place of the chain by a tool that does not work on the text. */
  instead?: string;
}) {
  useLocale();
  const desk = useDesk();
  const { steps } = desk.state;
  const [saving, setSaving] = useState(false);
  const trying = live && !editing ? live : null;
  const useful = trying && !doesNothing(trying);
  const save = steps.length || useful ? () => setSaving(true) : undefined;

  const run = (name: string, more: readonly Step[]) => {
    desk.edit(null);
    desk.setSteps([...steps, ...more.map((step) => ({ ...step, id: newId() }))], base);
    toast.success(t("Added the steps of “{name}”", { name }), { id: "recipe", action: { label: t("Undo"), onClick: desk.undo } });
  };
  useCommands([{ id: "keep", title: t("Keep this step"), group: t("Steps"), keys: "mod+enter", run: () => onKeep?.(), when: Boolean(useful && onKeep) }]);

  return (
    <div className={s.bar} data-desk-part="">
      {instead ? (
        <p className={s.none}>{instead}</p>
      ) : (
        <Chain stages={stages} open={editing ? desk.editing : null}>
          {trying ? (
            <li className={s.live}>
              <span className={s.trying}>
                <StepWords step={trying} />
              </span>
              <Button kind="quiet" icon={Plus} disabled={!useful} title={useful ? t("Then try another tool on the result") : t("Switch something on first")} onClick={onKeep}>
                {t("Keep this step")}
              </Button>
            </li>
          ) : null}
          {editing ? (
            <li className={s.live}>
              <Button kind="quiet" icon={Check} onClick={() => desk.edit(null)}>
                {t("Done with this step")}
              </Button>
            </li>
          ) : null}
          {!steps.length && !trying ? <li className={s.none}>{t("No steps yet. This tool only looks at the text.")}</li> : null}
        </Chain>
      )}
      <div className={s.tools}>
        <Button kind="quiet" icon={Undo2} bare disabled={!desk.canUndo} title={desk.canUndo ? t("Undo") : t("Nothing to undo yet")} onClick={desk.undo}>
          {t("Undo")}
        </Button>
        <Button kind="quiet" icon={Redo2} bare disabled={!desk.canRedo} title={desk.canRedo ? t("Redo") : t("Nothing to redo")} onClick={desk.redo}>
          {t("Redo")}
        </Button>
        {instead ? null : <RecipeMenu onRun={run} onSave={save} />}
        {save ? (
          <Button icon={BookmarkPlus} className={s.save} onClick={save}>
            {t("Save as recipe")}
          </Button>
        ) : null}
      </div>
      <SaveDialog steps={useful ? [...steps, trying] : steps} open={saving} onClose={() => setSaving(false)} />
    </div>
  );
}
