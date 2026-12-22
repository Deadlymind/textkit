"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useBase, useDesk } from "@/components/desk/desk";
import { SentenceBars } from "@/components/desk/sentence-bars";
import { useChain } from "@/components/desk/use-chain";
import { useJob } from "@/components/desk/use-job";
import { ButtonLink } from "@/components/ui/button";
import { plural, t } from "@/i18n";
import type { Job } from "@/lib/text/engine";
import { skyline } from "@/lib/text/readability";
import { useLocale } from "@/use-locale";
import s from "./rhythm.module.css";

const COLUMNS = 24;
const LONG = 25;

/** Every sentence of the text on the sheet as a bar. */
export function Rhythm() {
  const language = useLocale();
  const desk = useDesk();
  const base = useBase(null, language);
  const { text } = useChain("rhythm", base, desk.state.steps, language);
  const settled = useDeferredValue(text);
  const job = useMemo<Extract<Job, { tool: "readability" }>>(() => ({ tool: "readability", text: settled }), [settled]);
  const { result, of } = useJob("rhythm-read", job);
  const [chosen, setChosen] = useState<number | null>(null);

  const sentences = result?.sentences ?? [];
  const bars = skyline(sentences, COLUMNS);
  // Until somebody picks one, the longest.
  const longest = bars.reduce((best, bar, index) => (bar.words > bars[best].words ? index : best), 0);
  const at = chosen !== null && chosen < bars.length ? chosen : longest;
  const bar = bars[at];
  const sentence = bar && sentences.slice(bar.first, bar.last + 1).find((one) => one.words === bar.words);
  const take = () => {
    if (desk.state.text === null) desk.takeMinutes();
    desk.edit(null);
  };
  return (
    <section className={`${s.rhythm} wrap`} aria-labelledby="rhythm-title" data-desk-part="">
      <div className={s.head}>
        <h2 id="rhythm-title">{t("Every sentence is a bar.")}</h2>
        <p>{t("Bars of one height sound dull, and a tower is a sentence that people start twice. These are the sentences on your sheet.")}</p>
      </div>
      {bar ? (
        <>
          <SentenceBars className={s.bars} bars={bars} at={at} limit={LONG} hover onPick={setChosen} />
          <div className={s.said} aria-live="polite">
            <p className={s.words}>{plural(bar.words, "{count} word", "{count} words")}</p>
            <blockquote data-user-content="" dir="auto">
              {sentence && of ? of.text.slice(sentence.from, sentence.to).replace(/\s+/g, " ").trim() : ""}
            </blockquote>
            <ButtonLink href="/tools/readability/" onClick={take}>
              {t("Check how it reads")}
            </ButtonLink>
          </div>
        </>
      ) : (
        <p className={s.none}>{t("Put a text on the sheet, and each of its sentences becomes a bar.")}</p>
      )}
    </section>
  );
}
