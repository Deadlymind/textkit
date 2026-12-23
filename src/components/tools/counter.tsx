"use client";

import { useMemo } from "react";
import { exportName } from "@/components/desk/files";
import { useJob, useSlow } from "@/components/desk/use-job";
import o from "@/components/options/options.module.css";
import { Check, Choice, Group, NumberBox } from "@/components/ui/fields";
import { plural, t } from "@/i18n";
import { byteCount, diagnostic, duration, number, percent, statistic } from "@/lib/presentation";
import { lengthLimits, type CountOptions, type TextStats } from "@/lib/text/count";
import type { Job } from "@/lib/text/engine";
import { Actions } from "./actions";
import { Bench } from "./bench";
import s from "./counter.module.css";
import { PathBar } from "./path-bar";
import { textPane, useWorkingText } from "./text-pane";
import { useTextIntake } from "./use-text";

/** The counts as a text of their own, to copy or to save. */
function report(stats: TextStats): string {
  const rows: [string, string][] = [
    ["Words", number(stats.words)],
    ["Characters", number(stats.characters)],
    ["Characters without spaces", number(stats.charactersNoSpaces)],
    ["Sentences", number(stats.sentences)],
    ["Paragraphs", number(stats.paragraphs)],
    ["Lines", number(stats.lines)],
    ["Unique words", number(stats.uniqueWords)],
    ["Average word length", number(stats.averageWordLength, 1)],
    ["Longest word", stats.longestWord || "-"],
    ["Size (UTF-8)", byteCount(stats.bytes)],
    ["Reading time", duration(stats.readingSeconds)],
    ["Speaking time", duration(stats.speakingSeconds)],
  ];
  const keywords = stats.keywords.slice(0, 15).map((k) => `  ${k.term}: ${number(k.count)} (${percent(k.percent, 1)})`);
  return [...rows.map(([label, value]) => statistic(label, value)), ...(keywords.length ? ["", t("Top keywords:"), ...keywords] : [])].join("\n");
}

function Counts({ stats }: { stats: TextStats }) {
  const rows: [label: string, value: string, own?: boolean][] = [
    [t("Without spaces"), number(stats.charactersNoSpaces)],
    [t("Sentences"), number(stats.sentences)],
    [t("Paragraphs"), number(stats.paragraphs)],
    [t("Lines"), number(stats.lines)],
    [t("Unique words"), number(stats.uniqueWords)],
    [t("Average word length"), number(stats.averageWordLength, 1)],
    [t("Longest word"), stats.longestWord || "–", true],
    [t("Size as UTF-8"), byteCount(stats.bytes)],
  ];
  return (
    <div className={s.report} translate="no">
      <dl className={s.large} aria-live="polite">
        <div>
          <dt>{t("Words")}</dt>
          <dd>{number(stats.words)}</dd>
        </div>
        <div>
          <dt>{t("Characters")}</dt>
          <dd>{number(stats.characters)}</dd>
        </div>
      </dl>
      <dl className={s.rows}>
        {rows.map(([label, value, own]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={own ? value : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <dl className={s.times}>
        <div>
          <dt>{t("Reading time")}</dt>
          <dd>{duration(stats.readingSeconds)}</dd>
        </div>
        <div>
          <dt>{t("Speaking time")}</dt>
          <dd>{duration(stats.speakingSeconds)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** A limit as a line of its full length, and the text as the ink on it. */
function Limit({ label, used, limit, note, right }: { label: string; used: number; limit: number; note?: string; right?: string }) {
  const over = used > limit;
  return (
    <li data-over={over || undefined}>
      <strong>{label}</strong>
      <span className={s.room}>{right ?? t(over ? "{n} over the limit" : "{n} left", { n: number(Math.abs(used - limit)) })}</span>
      <span className={s.line} aria-hidden="true">
        <i style={{ inlineSize: `${Math.min(1, used / limit) * 100}%` }} />
      </span>
      <small>{note ?? t("{used} of {limit} characters", { used: number(used), limit: number(limit) })}</small>
    </li>
  );
}

function Limits({ stats }: { stats: TextStats }) {
  const { sms } = stats;
  return (
    <section className={s.limits} aria-labelledby="limits-title">
      <h2 id="limits-title">{t("Does it fit?")}</h2>
      <ul>
        {lengthLimits.map(({ id, label, limit, measure, note }) => {
          const used = measure === "x" ? stats.xLength : stats.characters;
          return <Limit key={id} label={t(label)} used={used} limit={limit} note={[t("{used} of {limit} characters", { used: number(used), limit: number(limit) }), note ? t(note) : ""].filter(Boolean).join(". ")} />;
        })}
        <Limit
          label={t("Text message (SMS)")}
          used={sms.units}
          limit={Math.max(1, sms.segments) * sms.perSegment}
          right={plural(Math.max(1, sms.segments), "{count} message", "{count} messages")}
          note={
            sms.encoding === "Unicode" && stats.characters > 0
              ? t("This text needs Unicode (it has emoji or letters outside the basic SMS alphabet), so only 70 characters fit in one message.")
              : t("Fits the standard SMS alphabet: 160 characters in one message, 153 per part when it is split.")
          }
        />
      </ul>
    </section>
  );
}

function Keywords({ stats, options, blank }: { stats: TextStats; options: CountOptions; blank: boolean }) {
  const most = stats.keywords[0]?.percent || 1;
  return (
    <section className={s.keywords} aria-labelledby="keywords-title">
      <h2 id="keywords-title">{t("What it keeps saying")}</h2>
      {stats.keywords.length ? (
        // The keyboard has to reach a box that scrolls.
        <div className={s.scroll} tabIndex={0} role="region" aria-label={t("Keyword density")}>
          <table>
            <thead>
              <tr>
                <th scope="col">{options.keywordSize === 1 ? t("Word") : t("Phrase")}</th>
                <th scope="col">{t("Count")}</th>
                <th scope="col">{t("Share")}</th>
              </tr>
            </thead>
            <tbody translate="no">
              {stats.keywords.map((row) => (
                <tr key={row.term}>
                  <td dir="auto">{row.term}</td>
                  <td>{number(row.count)}</td>
                  <td>
                    <span className={s.share}>
                      <i aria-hidden="true" style={{ inlineSize: `${Math.min(100, (row.percent / most) * 100)}%` }} />
                      <span>{percent(row.percent, 1)}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={s.none}>{blank ? t("The most used words appear here once you add some text.") : options.keywordSize === 1 ? t("No words to list yet.") : t("No phrase of this length is repeated in the text.")}</p>
      )}
    </section>
  );
}

const sizes = ["1", "2", "3"] as const;
const sizeNames: Record<(typeof sizes)[number], string> = { "1": "1 word", "2": "2 words", "3": "3 words" };

export function Counter() {
  const work = useWorkingText("word-counter");
  const { desk, text, base, stages, folded } = work;
  const { strip, field, put } = useTextIntake();
  const { optionsOf } = desk;
  const options = useMemo(() => optionsOf("count"), [optionsOf]);
  const set = (change: Partial<CountOptions>) => desk.setOptions("count", change);
  const job = useMemo<Extract<Job, { tool: "count" }>>(() => ({ tool: "count", text, options }), [text, options]);
  const { result: stats, pending, error } = useJob("count", job);
  const output = stats && text ? report(stats) : "";
  const wrong = error ?? work.error;
  const slow = useSlow(pending || work.pending);

  return (
    <>
      {field}
      <PathBar base={base} stages={stages} />
      <Bench
        sheets={[textPane({ note: work.sample ? t("a sample, paste your own over it") : undefined, text, onType: (typed) => desk.type(typed, folded), onReplace: put, strip })]}
        result={{
          id: "result",
          name: t("Counts"),
          note: slow ? t("Working…") : null,
          // The words of an own text are named beside it already.
          answer: !stats || slow || !text ? null : work.sample ? plural(stats.words, "{count} word", "{count} words") : plural(stats.characters, "{count} character", "{count} characters"),
          natural: true,
          body: wrong ? (
            <p className={s.error} role="alert">
              {diagnostic(wrong)}
            </p>
          ) : stats ? (
            <Counts stats={stats} />
          ) : (
            <div className={s.report} />
          ),
        }}
        optionsName={t("How to count")}
        options={
          <div className={o.panel}>
            <Group title={t("Time")}>
              <NumberBox label={t("Reading speed (words/min)")} value={options.readingWpm} min={50} max={1000} onChange={(readingWpm) => set({ readingWpm })} />
              <NumberBox label={t("Speaking speed (words/min)")} value={options.speakingWpm} min={50} max={400} onChange={(speakingWpm) => set({ speakingWpm })} />
            </Group>
            <Group title={t("Keyword density")}>
              <Choice
                label={t("Phrase length")}
                value={String(options.keywordSize) as (typeof sizes)[number]}
                options={sizes.map((value) => ({ value, label: t(sizeNames[value]) }))}
                onChange={(size) => set({ keywordSize: Number(size) as CountOptions["keywordSize"] })}
              />
              <Check label={t("Leave out common words (the, and, of…)")} checked={options.excludeStopWords} onChange={(excludeStopWords) => set({ excludeStopWords })} />
            </Group>
          </div>
        }
        below={
          stats ? (
            <div className={s.below}>
              <Limits stats={stats} />
              <Keywords stats={stats} options={options} blank={!text.trim()} />
            </div>
          ) : null
        }
        actions={
          <Actions
            slug="word-counter"
            output={output}
            file={`${exportName(desk.state.name, "counts")}.txt`}
            about={t("The report goes along as a text. To take your own text along, use the tabs above.")}
            onContinue={() => desk.put(output)}
          />
        }
      />
    </>
  );
}
