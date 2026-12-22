"use client";

import { BookmarkPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { describeStep } from "@/lib/describe";
import { changeShelf, newId, useShelf } from "@/lib/shelf";
import type { Step } from "@/lib/text/steps";
import { useLocale } from "@/use-locale";
import { StepWords } from "./chain";
import s from "./save-recipe.module.css";

function Form({ steps, onDone }: { steps: readonly Step[]; onDone: () => void }) {
  const router = useRouter();
  const { recipes } = useShelf();
  const [name, setName] = useState(() => [...new Set(steps.map((step) => describeStep(step).name))].join(", ").slice(0, 60));
  const trimmed = name.trim();
  const taken = recipes.find((recipe) => recipe.name.trim().toLowerCase() === trimmed.toLowerCase());
  const keep = async () => {
    const recipe = { id: taken?.id ?? newId(), name: trimmed, steps: steps.map((step) => ({ ...step, id: newId() })) };
    const stored = await changeShelf((now) => ({ ...now, recipes: [recipe, ...now.recipes.filter((one) => one.id !== recipe.id)] }));
    onDone();
    toast.success(t("Saved the recipe “{name}”", { name: recipe.name }), {
      description: stored ? undefined : t("This browser keeps nothing between visits, so save it as a file on the recipes page."),
      action: { label: t("Open recipes"), onClick: () => router.push(`/recipes/#${recipe.id}`) },
    });
  };
  return (
    <form
      className={s.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed) void keep();
      }}
    >
      <ol className={s.steps}>
        {steps.map((step) => (
          <li key={step.id}>
            <StepWords step={step} />
          </li>
        ))}
      </ol>
      <TextBox label={t("Name")} value={name} onChange={setName} error={trimmed ? undefined : t("Give the recipe a name.")} />
      {taken ? <p className={s.note}>{t("There is a recipe with this name already. Saving replaces it.")}</p> : null}
      <p className={s.row}>
        <Button kind="main" type="submit" disabled={!trimmed}>
          {taken ? t("Replace the recipe") : t("Save the recipe")}
        </Button>
        <Button kind="quiet" onClick={onDone}>
          {t("Cancel")}
        </Button>
      </p>
    </form>
  );
}

/** Keep the steps of a chain under a name, to use them on another text. */
export function SaveDialog({ steps, open, onClose }: { steps: readonly Step[]; open: boolean; onClose: () => void }) {
  useLocale();
  return (
    <Dialog open={open} onClose={onClose} title={t("Save as recipe")}>
      <Form steps={steps} onDone={onClose} />
    </Dialog>
  );
}

/** The same with a button that opens it. */
export function SaveRecipe({ steps }: { steps: readonly Step[] }) {
  useLocale();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={BookmarkPlus} onClick={() => setOpen(true)}>
        {t("Save as recipe")}
      </Button>
      <SaveDialog steps={steps} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
