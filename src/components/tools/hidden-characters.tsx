"use client";

import { useDeferredValue, useMemo } from "react";
import { markedLength, type MarkKind, type MarkLayer } from "@/components/desk/sheet";
import { plural, t } from "@/i18n";
import { hiddenWords, nameOf } from "@/lib/describe";
import { number } from "@/lib/presentation";
import { mostMarks } from "@/lib/text/engine";
import { codePoint, findHidden, type HiddenKind, type HiddenResult } from "@/lib/text/hidden";
import { carry } from "@/lib/text/marks";
import s from "./lists.module.css";
import { StepBench, useStepBench } from "./step-bench";

const markOf = (kind: HiddenKind): MarkKind => (kind === "lookAlikes" || kind === "styled" ? kind : "hidden");

function Found({ result }: { result: HiddenResult | null }) {
  if (!result?.rows.length) {
    return (
      <div className={s.list}>
        <p className={s.empty}>{t("Nothing hides in this text. Every character in it can be seen, and is what it looks like.")}</p>
      </div>
    );
  }
  return (
    // The keyboard has to reach a box that scrolls.
    <div className={s.list} tabIndex={0} role="region" aria-label={t("Found")}>
      {result.messages.map((message) => (
        <p key={message} className={s.message}>
          {t("A message is written into this text with characters that no app shows:")} <q translate="no">{message}</q>
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th scope="col">{t("Character")}</th>
            <th scope="col" className={s.right}>
              {t("Times")}
            </th>
            <th scope="col">{t("Becomes")}</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row) => (
            <tr key={row.code}>
              <td>
                <strong translate={row.name.rare ? "no" : undefined} lang={row.name.rare ? "en" : undefined}>
                  {nameOf(row.name)}
                </strong>
                <span className={s.fine}>
                  <span translate="no">{codePoint(row.code)}</span>, {t(hiddenWords[row.kind])}, {row.lines.length > 1 ? t("lines {list}", { list: row.lines.map((line) => number(line)).join(", ") }) : t("line {n}", { n: number(row.lines[0] ?? 1) })}
                </span>
              </td>
              <td className={s.right}>{number(row.count)}</td>
              <td translate="no">{row.to === "" ? t("nothing") : row.to === " " ? t("a space") : row.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HiddenCharacters() {
  const bench = useStepBench("hidden-characters", "hidden");
  const { text, options, result } = bench;
  const settled = useDeferredValue(text);
  const found = useMemo(() => (settled.length > markedLength ? [] : findHidden(settled, options, mostMarks).filter((hit) => options[hit.kind])), [settled, options]);
  const layers = useMemo<MarkLayer[]>(
    () =>
      (["hidden", "lookAlikes", "styled"] as const).map((kind) => ({
        kind,
        places: carry(
          found.filter((hit) => markOf(hit.kind) === kind).map((hit) => ({ from: hit.at, to: hit.at + hit.length })),
          settled,
          text,
        ),
      })),
    [found, settled, text],
  );
  const total = result?.rows.reduce((sum, row) => sum + row.count, 0) ?? 0;
  return (
    <StepBench
      bench={bench}
      about="plain"
      layers={layers}
      views={["list", "plain"]}
      listName={t("Found")}
      list={<Found result={result} />}
      note={result && total ? plural(result.count, "{count} of {total} taken care of", "{count} of {total} taken care of", { total: number(total) }) : result && text ? t("Nothing is hidden") : ""}
    />
  );
}
