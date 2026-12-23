"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { classicText, forgetClassic } from "@/components/desk/classic-text";
import { DRAFT, type DeskState, useDesk } from "@/components/desk/desk";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { locale, plural, t } from "@/i18n";
import { readKey, toast } from "@/kit";
import { asideOf, type Kept } from "@/kit/keep";
import { clearShelf, useShelf, useShelfReady } from "@/lib/shelf";
import { countWords } from "@/lib/text/count";
import { getTool } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./pages.module.css";

/** What lies on a desk, in a few words. Nothing at all while it only shows its samples. */
function contents({ text, minutes, steps, other }: DeskState): string {
  if (text === null && !minutes && !steps.length && !other) return "";
  const words = text === null ? (minutes ? t("the sample from the front page") : t("no text")) : plural(countWords(text.slice(0, 1_000_000)), "{count} word", "{count} words");
  return [words, steps.length ? plural(steps.length, "{count} step", "{count} steps") : "", other ? t("a second text to compare") : ""].filter(Boolean).join(", ");
}

/** With different texts in two tabs one of them is set aside. It is read again after every change to what is stored. */
function useAside(savedAt: number | null): DeskState | null {
  const [aside, setAside] = useState<DeskState | null>(null);
  useEffect(() => {
    let wanted = true;
    readKey<Kept<{ state: DeskState }>>(asideOf(DRAFT)).then(
      (found) => {
        if (wanted) setAside(found?.value.state ?? null);
      },
      () => undefined,
    );
    return () => {
      wanted = false;
    };
  }, [savedAt]);
  return aside;
}

/** What TextKit has kept in this browser, looked up right now, and the button that removes it. */
export function StoredWork() {
  useLocale();
  const desk = useDesk();
  const aside = useAside(desk.savedAt);
  const { favourites, recent, recipes } = useShelf();
  const shelfReady = useShelfReady();
  const [asking, setAsking] = useState(false);
  const kept: [what: string, how: string][] = [];
  if (desk.savedAt !== null) {
    const options = Object.keys(desk.state.options).length;
    // A text of the classic design is on the desk, but not stored by this one.
    const mine = desk.state.lent ? "" : contents(desk.state);
    if (mine) kept.push([t("The text on your desk"), mine]);
    if (options) kept.push([t("The options you chose"), plural(options, "for {count} tool", "for {count} tools")]);
  }
  const lastKept = kept.length ? desk.savedAt : null;
  const theirs = aside ? contents(aside) : "";
  if (theirs) kept.push([t("A version from another tab"), theirs]);
  const classic = desk.ready ? classicText() : null;
  if (classic) kept.push([t("A text in the classic design"), t("{words}, until this tab is closed", { words: plural(countWords(classic.text), "{count} word", "{count} words") })]);
  if (recipes.length) kept.push([t("Your recipes"), recipes.map((recipe) => recipe.name).join(", ")]);
  if (favourites.length) kept.push([t("Favourite tools"), favourites.map((slug) => t(getTool(slug).name)).join(", ")]);
  if (recent.length) kept.push([t("Tools used last"), recent.map((slug) => t(getTool(slug).name)).join(", ")]);
  const ready = desk.ready && shelfReady;

  const clear = async () => {
    desk.forget();
    forgetClassic();
    await clearShelf();
    setAsking(false);
    toast.success(t("Your saved work is gone from this browser."));
  };
  return (
    <section className={s.stored} aria-labelledby="stored-title">
      <h2 id="stored-title">{t("What is kept in this browser right now")}</h2>
      {!ready ? (
        <p>{t("Looking…")}</p>
      ) : kept.length ? (
        <dl>
          {kept.map(([what, how]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd data-user-content="" dir="auto">
                {how}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{t("Nothing. Once you work on a text, it is listed here.")}</p>
      )}
      {lastKept !== null ? <p className={s.small}>{t("Last kept on {date}.", { date: new Date(lastKept).toLocaleString(locale(), { dateStyle: "long", timeStyle: "short" }) })}</p> : null}
      <Button kind="main" icon={Trash2} disabled={!ready || !kept.length} title={kept.length ? undefined : t("There is nothing to clear")} onClick={() => setAsking(true)}>
        {t("Clear saved work")}
      </Button>
      <Dialog open={asking} onClose={() => setAsking(false)} title={t("Clear saved work?")}>
        <p>{t("This removes everything listed on this page from this browser: texts, options, recipes and favourites. It cannot be undone.")}</p>
        <p className={s.row}>
          <Button kind="main" onClick={() => void clear()}>
            {t("Clear saved work")}
          </Button>
          <Button kind="quiet" onClick={() => setAsking(false)}>
            {t("Keep it")}
          </Button>
        </p>
      </Dialog>
    </section>
  );
}

/** A date in the words of the language of the page. */
export function LastChanged({ date }: { date: string }) {
  useLocale();
  return <p className={s.small}>{t("Last changed on {date}.", { date: new Date(date).toLocaleDateString(locale(), { dateStyle: "long", timeZone: "UTC" }) })}</p>;
}
