"use client";

import { Pencil } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { exportName } from "@/components/desk/files";
import { SentenceBars } from "@/components/desk/sentence-bars";
import { showPlace, type MarkLayer } from "@/components/desk/sheet";
import { useJob, useSlow } from "@/components/desk/use-job";
import o from "@/components/options/options.module.css";
import { Button } from "@/components/ui/button";
import { Group, NumberBox } from "@/components/ui/fields";
import { plural, t } from "@/i18n";
import { diagnostic, number, percent, statistic } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import { carry } from "@/lib/text/marks";
import { skyline, type ReadabilityResult, type Sentence } from "@/lib/text/readability";
import { Actions } from "./actions";
import { Bench } from "./bench";
import { PathBar } from "./path-bar";
import s from "./readability.module.css";
import { lengthOf, TextSheet, useWorkingText } from "./text-pane";
import { useTextIntake } from "./use-text";

const COLUMNS = 60;
const LISTED = 6;

const levels = ["very easy", "easy", "medium", "hard", "very hard"] as const;
const lixLevel = (lix: number) => (lix < 30 ? 0 : lix < 40 ? 1 : lix < 50 ? 2 : lix < 60 ? 3 : 4);
const easeLevel = (score: number) => (score >= 80 ? 0 : score >= 65 ? 1 : score >= 50 ? 2 : score >= 30 ? 3 : 4);
const company = ["Children's books", "Novels", "Newspapers", "Official letters", "Laws"] as const;

const languageNames: Record<string, string> = { en: "English", de: "German", es: "Spanish", fr: "French", it: "Italian", nl: "Dutch", pt: "Portuguese", ru: "Russian" };

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

function report(result: ReadabilityResult, text: string, long: number): string {
  const rows = [
    statistic("Sentences", result.total),
    statistic("Words per sentence", number(result.average, 1)),
    statistic("Typical sentence", number(result.median)),
    statistic("Longest sentence", number(result.longest)),
    statistic("Words over six letters", percent(result.longWords, 0)),
  ];
  if (result.lix !== null) rows.push(`${statistic("LIX", number(result.lix))} (${t(levels[lixLevel(result.lix)])})`);
  if (result.ease) rows.push(`${statistic("Reading ease", number(result.ease.score))} (${t(levels[easeLevel(result.ease.score)])}, ${t(languageNames[result.ease.language])})`);
  const longOnes = result.sentences.filter((sentence) => sentence.words > long);
  if (longOnes.length) rows.push("", t("Sentences with more than {n} words:", { n: number(long) }), ...longOnes.slice(0, 200).map((one) => `${number(one.words)}: ${flat(text.slice(one.from, one.to))}`));
  return rows.join("\n");
}

/** Five steps from easy to hard, with the one this text is on. */
function Scale({ name, value, level, names, note }: { name: string; value: string; level: number; names: readonly string[]; note?: string }) {
  return (
    <div className={s.scale}>
      <p>
        <strong>{name}</strong> <span>{value}</span> {t(levels[level])}
      </p>
      <ol aria-hidden="true">
        {names.map((one, index) => (
          <li key={one} data-here={index === level || undefined}>
            <span>{t(one)}</span>
          </li>
        ))}
      </ol>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

export function Readability() {
  const work = useWorkingText("readability");
  const { desk, text, base, stages, folded } = work;
  const { strip, field: files, put } = useTextIntake();
  const { long } = desk.optionsOf("readability");
  const job = useMemo<Extract<Job, { tool: "readability" }>>(() => ({ tool: "readability", text }), [text]);
  const { result, of, pending, error } = useJob("readability", job);
  const [picked, setPicked] = useState<number | null>(null);
  const [side, setSide] = useState("text");
  const sheet = useRef<HTMLTextAreaElement>(null);

  // While somebody types, the sentences move along with their words until they are counted again.
  const sentences = useMemo<Sentence[]>(() => {
    if (!result || !of) return [];
    if (of.text === text) return result.sentences;
    return result.sentences.flatMap((sentence) => carry([sentence], of.text, text).map((place) => ({ ...place, words: sentence.words })));
  }, [result, of, text]);
  const at = picked !== null && picked < sentences.length ? picked : null;
  const chosen = at === null ? null : sentences[at];
  const layers = useMemo<MarkLayer[]>(() => [{ kind: "long", places: sentences.filter((one) => one.words > long) }, ...(chosen ? [{ kind: "chosen" as const, places: [chosen] }] : [])], [sentences, long, chosen]);
  const bars = useMemo(() => skyline(sentences, COLUMNS), [sentences]);
  const bar = at === null ? bars.reduce((best, one, index) => (one.words > bars[best].words ? index : best), 0) : bars.findIndex((one) => at >= one.first && at <= one.last);
  const longest = useMemo(
    () =>
      sentences
        .map((one, index) => ({ ...one, index }))
        .filter((one) => one.words > long)
        .sort((a, b) => b.words - a.words),
    [sentences, long],
  );

  const pick = (index: number) => {
    setPicked(index);
    showPlace(sheet.current, sentences[index].from, sentences[index].to, false);
  };
  const pickBar = (index: number) => {
    const group = bars[index];
    const best = sentences.slice(group.first, group.last + 1).findIndex((one) => one.words === group.words);
    pick(group.first + Math.max(0, best));
  };
  const rewrite = (sentence: Sentence) => {
    setSide("text");
    // On a phone the sheet has to be there first.
    setTimeout(() => showPlace(sheet.current, sentence.from, sentence.to), 0);
  };
  const shown = chosen ?? (bars[bar] ? sentences.slice(bars[bar].first, bars[bar].last + 1).find((one) => one.words === bars[bar].words) : undefined);
  const output = result && result.total && of ? report(result, of.text, long) : "";
  const wrong = error ?? work.error;
  const slow = useSlow(pending || work.pending);

  return (
    <>
      {files}
      <PathBar base={base} stages={stages} />
      <Bench
        side={side}
        onSide={setSide}
        sheets={[
          {
            id: "text",
            name: t("Text"),
            note: work.sample ? t("a sample, paste your own over it") : lengthOf(text),
            strip,
            body: <TextSheet text={text} onType={(typed) => desk.type(typed, folded)} onReplace={put} layers={layers} lit="chosen" field={sheet} />,
          },
        ]}
        result={{
          id: "result",
          name: t("How it reads"),
          note: slow ? t("Working…") : result?.total ? plural(result.total, "{count} sentence", "{count} sentences") : null,
          answer: result?.total ? plural(result.total, "{count} sentence", "{count} sentences") : null,
          natural: true,
          body: wrong ? (
            <p className={s.error} role="alert">
              {diagnostic(wrong)}
            </p>
          ) : !result?.total || !bars.length ? (
            <div className={s.report}>
              <p className={s.none}>{t("Put a text on the sheet, and each of its sentences becomes a bar.")}</p>
            </div>
          ) : (
            <div className={s.report}>
              <SentenceBars bars={bars} at={bar} limit={long} showLimit onPick={pickBar} />
              {shown ? (
                <div className={s.sentence}>
                  <p aria-live="polite">
                    <strong>{plural(shown.words, "{count} word", "{count} words")}</strong> <q data-user-content="">{flat(text.slice(shown.from, shown.to))}</q>
                  </p>
                  <Button icon={Pencil} onClick={() => rewrite(shown)}>
                    {t("Rewrite it")}
                  </Button>
                </div>
              ) : null}
              <dl className={s.numbers}>
                <div>
                  <dt>{t("Words per sentence")}</dt>
                  <dd>{number(result.average, 1)}</dd>
                </div>
                <div>
                  <dt>{t("Typical sentence")}</dt>
                  <dd>{number(result.median)}</dd>
                </div>
                <div>
                  <dt>{t("Longest sentence")}</dt>
                  <dd>{number(result.longest)}</dd>
                </div>
                <div>
                  <dt>{t("Words over six letters")}</dt>
                  <dd>{percent(result.longWords, 0)}</dd>
                </div>
              </dl>
              {result.lix !== null ? <Scale name={t("LIX")} value={number(result.lix)} level={lixLevel(result.lix)} names={company} /> : null}
              {result.ease ? <Scale name={t("Reading ease")} value={number(result.ease.score)} level={easeLevel(result.ease.score)} names={levels} note={t("Flesch's formula, version: {language}. The language is recognised from the text.", { language: t(languageNames[result.ease.language]) })} /> : null}
            </div>
          ),
        }}
        optionsName={t("Long sentences")}
        options={
          <div className={o.panel}>
            <NumberBox label={t("Mark sentences with more than")} unit={t("words")} value={long} min={5} max={200} onChange={(next) => desk.setOptions("readability", { long: next })} />
            <Group title={longest.length ? plural(longest.length, "{count} sentence is longer", "{count} sentences are longer") : t("No sentence is longer")}>
              {longest.length ? (
                <ol className={s.long}>
                  {longest.slice(0, LISTED).map((one) => (
                    <li key={one.index}>
                      <button type="button" aria-pressed={at === one.index} onClick={() => pick(one.index)}>
                        <strong>{number(one.words)}</strong>
                        <span data-user-content="" dir="auto">
                          {flat(text.slice(one.from, Math.min(one.to, one.from + 160)))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={s.none}>{t("Try a smaller number to see which ones come next.")}</p>
              )}
              {longest.length > LISTED ? <p className={s.none}>{t("and {n} more, marked in the text", { n: number(longest.length - LISTED) })}</p> : null}
            </Group>
          </div>
        }
        actions={
          <Actions
            slug="readability"
            output={output}
            file={`${exportName(desk.state.name, "readability")}.txt`}
            about={t("The report goes along as a text. To take your own text along, use the tabs above.")}
            onContinue={() => desk.put(output)}
          />
        }
      />
    </>
  );
}
