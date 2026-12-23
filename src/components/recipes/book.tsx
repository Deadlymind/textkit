"use client";

import { BookmarkPlus, Copy, FileDown, FileUp, Link2, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pickByKey, readTextFile, textFiles } from "@/components/desk/files";
import { Button } from "@/components/ui/button";
import { TextBox } from "@/components/ui/fields";
import { plural, t } from "@/i18n";
import { copy, fileName, save, toast, useCommands, useHistory, useIntake } from "@/kit";
import { readyRecipes } from "@/lib/ready-recipes";
import { changeShelf, newId, useForeignTurns, useShelf, useShelfReady } from "@/lib/shelf";
import { readRecipe, readRecipeLink, recipeEnding, writeRecipe, writeRecipeLink, type Recipe, type RecipeProblem } from "@/lib/text/recipe";
import type { Step } from "@/lib/text/steps";
import { homeOfStep, type ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./recipes.module.css";
import { roomFor, RunFiles, toPile, type Pile } from "./run-files";
import { RunText, useOneText } from "./run-text";
import { RecipeSteps } from "./steps";

const problems: Record<RecipeProblem, string> = {
  "not-json": "It is not a recipe file. Recipe files end in .textkit.json.",
  "not-a-recipe": "It holds something else. Recipe files end in .textkit.json.",
  "unknown-step": "It has a step that this version does not know, or too many of them.",
  empty: "There are no steps in it.",
};

/** "One tidy list" becomes "One tidy list 2" when that name is taken, also by one of the ready recipes. */
function freeName(name: string, own: readonly Recipe[]): string {
  const used = new Set([...own.map((recipe) => recipe.name), ...readyRecipes.map((recipe) => t(recipe.name))].map((one) => one.trim().toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name} ${n}`;
  return free;
}

const copySteps = (steps: readonly Step[]): Step[] => steps.map((step) => ({ ...step, id: newId() }));

/** A recipe that came along in the address itself. It is shown, and only stays when somebody keeps it. */
interface Guest {
  recipe: Recipe;
  link: string;
}

interface Asked {
  chosen?: string;
  guest?: Guest;
  /** What the address promised and nobody finds. */
  missing?: "link" | "recipe";
}

/** What the address asks for: a recipe of this browser, or one that somebody has sent. */
function asked(stored: readonly Recipe[]): Asked {
  const hash = window.location.hash.slice(1);
  if (!hash || document.getElementById(hash)) return {};
  if (hash.startsWith("r=")) {
    const link = hash.slice(2);
    const recipe = readRecipeLink(link, newId);
    return recipe ? { chosen: recipe.id, guest: { recipe, link } } : { missing: "link" };
  }
  let id = "";
  try {
    id = decodeURIComponent(hash);
  } catch {
    // Somebody typed it, and it is broken.
  }
  return [...stored, ...readyRecipes].some((recipe) => recipe.id === id) ? { chosen: id } : { missing: "recipe" };
}

/** All recipes as a box of cards, with one of them pulled out. The address decides which once the `stored` ones are `known`. */
function Book({ stored, known }: { stored: readonly Recipe[]; known: boolean }) {
  const language = useLocale();
  const { value: own, set, undo, redo, canUndo, canRedo, reset } = useHistory<readonly Recipe[]>(stored);
  const turns = useForeignTurns();
  const turn = useRef(turns);
  const [address] = useState<Asked>(() => (known ? asked(stored) : {}));
  const [chosen, setChosen] = useState(address.chosen ?? stored[0]?.id ?? readyRecipes[0].id);
  const [guest, setGuest] = useState(address.guest);
  const [missing, setMissing] = useState(address.missing);
  const [open, setOpen] = useState<string | null>(null);
  const [on, setOn] = useState<"text" | "files">("text");
  const [files, setFiles] = useState<readonly Pile[] | null>(null);
  const importing = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState(false);

  // What is on the page goes to the shelf, also when it is undone. What another tab has put there comes to the page.
  useEffect(() => {
    if (turn.current !== turns) {
      turn.current = turns;
      reset(stored);
    } else if (known && own !== stored) {
      void changeShelf((now) => ({ ...now, recipes: own })).then((kept) => setRefused(!kept));
    }
  }, [known, own, stored, turns, reset]);

  // Another address in the same tab: somebody has pasted a second link.
  useEffect(() => {
    const look = () => {
      const next = asked(own);
      if (next.guest) setGuest(next.guest);
      if (next.chosen) setChosen(next.chosen);
      setMissing(next.missing);
    };
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, [own]);

  const mine = own.find((recipe) => recipe.id === chosen);
  const sent = !mine && guest?.recipe.id === chosen ? guest.recipe : undefined;
  const given = mine || sent ? undefined : (readyRecipes.find((recipe) => recipe.id === chosen) ?? readyRecipes[0]);
  const steps: readonly Step[] = mine?.steps ?? sent?.steps ?? given?.steps ?? [];
  const name = mine?.name ?? (sent ? sent.name || t("Without a name") : t(given?.name ?? ""));
  const sample: ToolSlug | "pdf" = given?.sample ?? (steps[0] ? homeOfStep[steps[0].tool] : "text-cleaner");
  const one = useOneText(steps, sample);

  const choose = (id: string) => {
    setChosen(id);
    setOpen(null);
    setMissing(undefined);
    window.history.replaceState(null, "", id === guest?.recipe.id ? `#r=${guest.link}` : `#${encodeURIComponent(id)}`);
  };
  const add = (recipe: Recipe) => {
    set((now) => [recipe, ...now]);
    choose(recipe.id);
  };
  const change = (next: Partial<Recipe>, label?: string) => set((now) => now.map((recipe) => (recipe.id === chosen ? { ...recipe, ...next } : recipe)), label);
  const create = () => add({ id: newId(), name: freeName(t("New recipe"), own), steps: [] });
  const copyIt = () => add({ id: newId(), name: freeName(name, own), steps: copySteps(steps) });
  const keepIt = () => {
    copyIt();
    setGuest(undefined);
  };
  const remove = () => {
    if (!mine) return;
    const at = own.indexOf(mine);
    set((now) => now.filter((recipe) => recipe !== mine));
    choose((own[at + 1] ?? own[at - 1] ?? readyRecipes[0]).id);
    toast(t("Deleted “{name}”", { name: mine.name }), {
      id: "deleted",
      action: {
        label: t("Undo"),
        onClick: () => {
          set((now) => (now.some((recipe) => recipe.id === mine.id) ? now : [...now.slice(0, at), mine, ...now.slice(at)]));
          choose(mine.id);
        },
      },
    });
  };
  const copyLink = () => {
    const link = writeRecipeLink({ name, steps: [...steps] });
    if (link) void copy(`${window.location.origin}/recipes/?look=new#r=${link}`, t("Link copied. The recipe is in the link itself."));
    else toast.error(t("This recipe is too long for a link."), { id: "link", description: t("Share it as a file instead.") });
  };
  const saveFile = () => save(new Blob([writeRecipe({ name, steps: [...steps] })], { type: "application/json" }), fileName(name, recipeEnding, "recipe"));

  /** Null when the file is a recipe and has been taken in; else what is wrong with it. */
  const takeRecipe = (text: string): RecipeProblem | null => {
    const read = readRecipe(text, newId);
    if ("problem" in read) return read.problem;
    const recipe = { ...read.recipe, name: freeName(read.recipe.name || t("New recipe"), own) };
    add(recipe);
    toast.success(t("Added the recipe “{name}”", { name: recipe.name }), { id: "added" });
    return null;
  };
  const importFile = async (file: File) => {
    const opened = await readTextFile(file, language);
    if (!opened) return;
    const problem = takeRecipe(opened.text);
    if (problem) toast.error(t("{file} could not be added.", { file: file.name }), { description: t(problems[problem]) });
  };

  const { pick, field } = useIntake({
    accept: textFiles,
    multiple: true,
    enabled: known,
    dropText: t("Drop texts to run the recipe on, or a recipe to add"),
    onFiles: async (given) => {
      if (!roomFor([...(files ?? []), ...given])) return;
      const taken: Pile[] = [];
      for (const file of given) {
        const opened = await readTextFile(file, language);
        if (!opened) continue;
        if (file.name.endsWith(".json") && takeRecipe(opened.text) === null) continue;
        taken.push(toPile(opened, newId()));
      }
      if (!taken.length) return;
      setFiles((now) => [...(now ?? []), ...taken]);
      setOn("files");
    },
  });
  useCommands([
    { id: "undo", title: t("Undo"), group: t("Edit"), keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: t("Edit"), keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
    { id: "open", title: t("Choose files"), group: t("Recipes"), keys: "mod+o", run: () => pickByKey(pick), when: known },
    { id: "new-recipe", title: t("New recipe"), group: t("Recipes"), run: create, when: known },
    { id: "add-recipe", title: t("Add a recipe from a file"), group: t("Recipes"), run: () => importing.current?.click(), when: known },
  ]);

  const tab = (id: string, words: string, foreign: boolean) => (
    <li key={id}>
      <button type="button" aria-pressed={id === (mine?.id ?? sent?.id ?? given?.id)} data-user-content={foreign ? "" : undefined} onClick={() => choose(id)}>
        <span>{words}</span>
      </button>
    </li>
  );
  return (
    // Nothing can be changed until it is known what is on the shelf: it would be written over.
    <div className={s.book} inert={!known}>
      {field}
      <input
        ref={importing}
        type="file"
        hidden
        accept=".json,application/json"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // The same file can then be picked twice in a row.
          event.currentTarget.value = "";
          if (file) void importFile(file);
        }}
      />
      <div className={s.shelf}>
        <ul aria-label={t("Recipes")}>
          {guest ? tab(guest.recipe.id, guest.recipe.name || t("Without a name"), true) : null}
          {own.map((recipe) => tab(recipe.id, recipe.name || t("Without a name"), true))}
          {readyRecipes.map((recipe) => tab(recipe.id, t(recipe.name), false))}
        </ul>
        <p>
          <Button kind="quiet" icon={Plus} onClick={create}>
            {t("New recipe")}
          </Button>
          <Button kind="quiet" icon={FileUp} onClick={() => importing.current?.click()}>
            {t("Add from a file")}
          </Button>
        </p>
      </div>

      {missing ? (
        <p className={s.missing} role="alert">
          {missing === "link"
            ? t("This link does not hold a whole recipe. It may have been cut off on its way. Ask for it again, or for the recipe as a file.")
            : t("The recipe in this address is not in this browser. It was deleted, or made in another one.")}
        </p>
      ) : null}
      <article className={s.card} aria-label={name}>
        <section className={s.recipe} aria-label={t("The recipe")}>
          {mine ? <TextBox label={t("Name")} value={mine.name} onChange={(next) => change({ name: next.slice(0, 80) }, `name:${mine.id}`)} error={mine.name.trim() ? undefined : t("Give the recipe a name.")} /> : <h2>{name}</h2>}
          {given ? <p className={s.words}>{t(given.about)}</p> : null}
          {sent ? (
            <>
              <p className={s.words}>{t("This recipe came with a link and is not stored here yet.")}</p>
              <Button kind="main" icon={BookmarkPlus} className={s.keep} onClick={keepIt}>
                {t("Keep this recipe")}
              </Button>
            </>
          ) : null}
          <h3>{plural(steps.length, "{count} step", "{count} steps")}</h3>
          <RecipeSteps key={mine?.id ?? sent?.id ?? given?.id} steps={steps} stages={one.run.stages} open={open} onOpen={setOpen} onSteps={mine ? (next, label) => change({ steps: next }, label) : undefined} />
          <p className={s.buttons}>
            {mine ? (
              <>
                <Button kind="quiet" icon={Undo2} bare disabled={!canUndo} title={canUndo ? t("Undo") : t("Nothing to undo yet")} onClick={undo}>
                  {t("Undo")}
                </Button>
                <Button kind="quiet" icon={Redo2} bare disabled={!canRedo} title={canRedo ? t("Redo") : t("Nothing to redo")} onClick={redo}>
                  {t("Redo")}
                </Button>
              </>
            ) : null}
            {sent ? null : (
              <Button kind={mine ? "quiet" : "plain"} icon={Copy} onClick={copyIt}>
                {mine ? t("Duplicate") : t("Make a copy to change")}
              </Button>
            )}
            <Button kind="quiet" icon={Link2} disabled={!steps.length} title={steps.length ? t("Whoever opens the link gets the recipe") : t("Add a step first")} onClick={copyLink}>
              {t("Copy a link to it")}
            </Button>
            <Button kind="quiet" icon={FileDown} disabled={!steps.length} title={steps.length ? t("Whoever gets the file can add it here") : t("Add a step first")} onClick={saveFile}>
              {t("Share as a file")}
            </Button>
            {mine ? (
              <Button kind="quiet" icon={Trash2} onClick={remove}>
                {t("Delete")}
              </Button>
            ) : null}
          </p>
          {refused ? <p className={s.wrong}>{t("This browser keeps nothing between visits. Share the recipe as a file to have it again later.")}</p> : null}
        </section>

        <section className={s.run} aria-label={t("Run it")}>
          <div className={s.stay}>
            <div className={s.on} role="group" aria-label={t("Run it on")}>
              <button type="button" aria-pressed={on === "text"} onClick={() => setOn("text")}>
                {t("On one text")}
              </button>
              <button type="button" aria-pressed={on === "files"} onClick={() => setOn("files")}>
                {t("On many files")}
              </button>
            </div>
            {on === "text" ? <RunText name={name} steps={steps} one={one} /> : <RunFiles name={name} steps={steps} files={files} onPick={pick} onClear={() => setFiles(null)} />}
          </div>
        </section>
      </article>
    </div>
  );
}

export function RecipeBook() {
  const ready = useShelfReady();
  const { recipes } = useShelf();
  // Starts afresh once it is known what an earlier visit has left here.
  return <Book key={ready ? "read" : "waiting"} stored={recipes} known={ready} />;
}
