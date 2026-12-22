"use client";

import { useMemo, useState } from "react";
import { StepWords } from "@/components/desk/chain";
import { Button, ButtonLink } from "@/components/ui/button";
import { plural, t } from "@/i18n";
import { save } from "@/kit";
import { number } from "@/lib/presentation";
import { readyRecipes } from "@/lib/ready-recipes";
import { defaultLineOptions } from "@/lib/text/lines";
import { runChain, type Step } from "@/lib/text/steps";
import { zip } from "@/lib/text/zip";
import { useLocale } from "@/use-locale";
import s from "./belt.module.css";

/** Sign-up lists the way they come in: names twice, in all spellings, with gaps. */
const files = [
  { name: "monday.txt", text: "Tom\nMira \nAyo\n\ntom\nLena\n  Mira\n" },
  { name: "tuesday.txt", text: "Omar\nYuki\nomar\nZoë\n\n Björn\nYuki\n" },
  { name: "wednesday.txt", text: "Lena\n\nLENA\nInés\nTom\nInés  \nAyo\n" },
  { name: "thursday.txt", text: "Mira\nOmar\nBjörn\nmira\n\nOmar\nZoë\n" },
];
const steps: readonly Step[] = [
  { id: "belt-1", tool: "lines", options: { ...defaultLineOptions, trim: "both", removeEmpty: true, dedupe: true, dedupeIgnoreCase: true } },
  { id: "belt-2", tool: "lines", options: { ...defaultLineOptions, sortBy: "alpha" } },
  { id: "belt-3", tool: "lines", options: { ...defaultLineOptions, number: true } },
];
const linesOf = (text: string) => text.split("\n").filter((line, index, all) => index < all.length - 1 || line !== "");

/** A recipe at work: the same steps on four files, and all of them back in one ZIP. */
export function Belt() {
  const language = useLocale();
  const [ran, setRan] = useState(false);
  const results = useMemo(() => files.map((file) => runChain(file.text, steps, language).output), [language]);
  const download = () => {
    const encoder = new TextEncoder();
    save(new Blob([zip(files.map((file, index) => ({ name: file.name, data: encoder.encode(results[index]) })))], { type: "application/zip" }), "pie-club-lists.zip");
  };
  return (
    <section className={`${s.belt} wrap`} aria-labelledby="belt-title">
      <div className={s.recipe}>
        <h2 id="belt-title">{t("Do it once. Then to every file.")}</h2>
        <p>{t("The steps you take on one text can be kept as a recipe. A recipe runs on a whole pile of files and hands them back in one ZIP.")}</p>
        <ol>
          {steps.map((step) => (
            <li key={step.id}>
              <StepWords step={step} />
            </li>
          ))}
        </ol>
      </div>
      <div className={s.work}>
        <ul className={s.files} data-ran={ran || undefined}>
          {files.map((file, index) => {
            const before = linesOf(file.text);
            const after = linesOf(results[index]);
            const lines = ran ? after : before;
            return (
              <li key={file.name}>
                <strong translate="no">{file.name}</strong>
                <pre translate="no" dir="auto">
                  {lines.map((line, at) => (
                    <span key={`${ran}-${at}`}>{line || " "}</span>
                  ))}
                </pre>
                <p>{ran ? <span className="marker">{plural(before.length, "{count} line, now {after}", "{count} lines, now {after}", { after: number(after.length) })}</span> : plural(before.length, "{count} line", "{count} lines")}</p>
              </li>
            );
          })}
        </ul>
        <div className={s.buttons}>
          {ran ? (
            <>
              <Button kind="main" onClick={download}>
                {t("Save all four as a ZIP")}
              </Button>
              <Button onClick={() => setRan(false)}>{t("Put them back")}</Button>
            </>
          ) : (
            <Button kind="main" onClick={() => setRan(true)}>
              {t("Run it on four files")}
            </Button>
          )}
          <ButtonLink href="/recipes/">{plural(readyRecipes.length, "See the ready recipe", "See {count} ready recipes")}</ButtonLink>
        </div>
      </div>
    </section>
  );
}
