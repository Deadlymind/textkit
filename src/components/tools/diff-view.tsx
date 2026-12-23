"use client";

import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import type { DiffPart, DiffResult, DiffRow } from "@/lib/text/diff";
import s from "./diff.module.css";

/** How many rows are shown at once. */
export const PAGE = 1500;

/** The part of a long comparison that is on show. */
export interface Portion {
  from: number;
  to: number;
}

/** A line break that came or went is given a sign. It is drawn, so nobody copies it along. */
function Breaks({ text = "" }: { text?: string }) {
  if (!text.includes("\n")) return text;
  return text.split(/(?=\n)/).map((piece, index) => (
    <Fragment key={index}>
      {piece.startsWith("\n") ? <i className={s.break} /> : null}
      {piece}
    </Fragment>
  ));
}

/** One side of a changed line, with the words that differ picked out. */
function Detail({ parts, side, whole }: { parts: DiffPart[] | undefined; side: "a" | "b"; whole: string }) {
  if (!parts) return side === "a" ? <del>{whole}</del> : <ins>{whole}</ins>;
  return parts.map((part, index) => {
    if (part.t === 0) return <Fragment key={index}>{side === "a" ? part.a : (part.b ?? part.a)}</Fragment>;
    if (part.t === -1) return side === "a" ? <del key={index}>{part.a}</del> : null;
    return side === "b" ? <ins key={index}>{part.b}</ins> : null;
  });
}

function Skip({ count, span }: { count: number; span: number }) {
  return (
    <tr className={s.skip}>
      <td colSpan={span}>{plural(count, "{count} line is the same", "{count} lines are the same")}</td>
    </tr>
  );
}

/** Rows with the number of the change they begin, so that one can go from change to change. */
interface Marked {
  row: DiffRow;
  /** Set on the first row of a change. */
  hunk: number | undefined;
}

const place = (hunk: number | undefined) => (hunk === undefined ? {} : { "data-hunk": hunk, tabIndex: -1 });

function Split({ rows }: { rows: readonly Marked[] }) {
  return (
    <table dir="ltr" className={s.split}>
      <caption className="sr">{t("Line by line comparison, the original beside the changed text")}</caption>
      <colgroup>
        <col className={s.count} />
        <col />
        <col className={s.count} />
        <col />
      </colgroup>
      <thead className="sr">
        <tr>
          <th scope="col">{t("Original line")}</th>
          <th scope="col">{t("Original text")}</th>
          <th scope="col">{t("Changed line")}</th>
          <th scope="col">{t("Changed text")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ row, hunk }, index) => {
          if (row.t === "skip") return <Skip key={index} count={row.count} span={4} />;
          const parts = row.t === "change" ? row.parts : undefined;
          return (
            <tr key={index} data-t={row.t} {...place(hunk)}>
              <td>{row.t === "insert" ? "" : number(row.an)}</td>
              <td dir="auto" translate="no">
                {row.t === "insert" ? null : row.t === "equal" ? row.a : <Detail parts={parts} side="a" whole={row.a} />}
              </td>
              <td>{row.t === "delete" ? "" : number(row.bn)}</td>
              <td dir="auto" translate="no">
                {row.t === "delete" ? null : row.t === "equal" ? row.b : <Detail parts={parts} side="b" whole={row.b} />}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Inline({ rows }: { rows: readonly Marked[] }) {
  const line = (key: string, kind: "equal" | "delete" | "insert", an: number | undefined, bn: number | undefined, hunk: number | undefined, content: ReactNode) => (
    <tr key={key} data-t={kind} {...place(hunk)}>
      <td>{an === undefined ? "" : number(an)}</td>
      <td>{bn === undefined ? "" : number(bn)}</td>
      <td>
        <span aria-hidden="true">{kind === "delete" ? "−" : kind === "insert" ? "+" : ""}</span>
        <span className="sr">{kind === "delete" ? t("Removed") : kind === "insert" ? t("Added") : ""}</span>
      </td>
      <td dir="auto" translate="no">
        {content}
      </td>
    </tr>
  );
  return (
    <table dir="ltr" className={s.inline}>
      <caption className="sr">{t("Line by line comparison with removed and added lines in one column")}</caption>
      <colgroup>
        <col className={s.count} />
        <col className={s.count} />
        <col className={s.sign} />
        <col />
      </colgroup>
      <tbody>
        {rows.map(({ row, hunk }, index) => {
          if (row.t === "skip") return <Skip key={index} count={row.count} span={4} />;
          if (row.t === "equal") return line(`${index}`, "equal", row.an, row.bn, undefined, row.b);
          if (row.t === "delete") return line(`${index}`, "delete", row.an, undefined, hunk, <del>{row.a}</del>);
          if (row.t === "insert") return line(`${index}`, "insert", undefined, row.bn, hunk, <ins>{row.b}</ins>);
          return (
            <Fragment key={index}>
              {line(`${index}a`, "delete", row.an, undefined, hunk, <Detail parts={row.parts} side="a" whole={row.a} />)}
              {line(`${index}b`, "insert", undefined, row.bn, undefined, <Detail parts={row.parts} side="b" whole={row.b} />)}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

/** Words or characters: the running text with the pieces that differ. */
function Flow({ parts, first, hunks, side }: { parts: readonly DiffPart[]; first: number; hunks: ReadonlyMap<number, number>; side: "a" | "b" | "both" }) {
  const nodes: ReactNode[] = [];
  parts.forEach((part, index) => {
    if (part.hiddenCharacters) {
      nodes.push(
        <span key={index} className={s.cut}>
          {plural(part.hiddenCharacters, "{count} character is the same", "{count} characters are the same")}
        </span>,
      );
    } else if (part.t === 0) nodes.push(<Fragment key={index}>{side === "a" ? part.a : (part.b ?? part.a)}</Fragment>);
    else if (part.t === -1 ? side !== "b" : side !== "a") {
      const at = place(hunks.get(first + index));
      nodes.push(
        part.t === -1 ? (
          <del key={index} {...at}>
            <Breaks text={part.a} />
          </del>
        ) : (
          <ins key={index} {...at}>
            <Breaks text={part.b} />
          </ins>
        ),
      );
    }
  });
  return (
    <div dir="auto" translate="no" className={s.flow}>
      {nodes}
    </div>
  );
}

/**
 * A comparison, side by side or in one column. Very long ones come in portions. `starts` are the
 * places where a change begins.
 */
export function DiffView({ result, starts, inline, portion: { from, to }, onPortion }: { result: DiffResult; starts: readonly number[]; inline: boolean; portion: Portion; onPortion: (next: Portion) => void }) {
  const hunks = new Map(starts.map((index, hunk) => [index, hunk]));
  const total = result.rows?.length ?? result.parts?.length ?? 0;
  const rows = (result.rows ?? []).slice(from, to).map((row, index): Marked => ({ row, hunk: hunks.get(from + index) }));
  const flow = { parts: (result.parts ?? []).slice(from, to), first: from, hunks };
  const shown = Math.min(to, total) - from;
  return (
    <>
      {from > 0 ? (
        <p className={s.more}>
          <Button onClick={() => onPortion({ from: Math.max(0, from - PAGE), to })}>{t("Show what comes before")}</Button>
        </p>
      ) : null}
      {result.rows ? (
        // The keyboard has to reach a table that scrolls sideways.
        <div className={s.scroll} tabIndex={0} role="region" aria-label={t("Differences")}>
          {inline ? <Inline rows={rows} /> : <Split rows={rows} />}
        </div>
      ) : inline ? (
        <Flow {...flow} side="both" />
      ) : (
        <div className={s.columns}>
          <Flow {...flow} side="a" />
          <Flow {...flow} side="b" />
        </div>
      )}
      {total > to ? (
        <p className={s.more}>
          {result.rows ? t("Showing {shown} of {total} rows.", { shown: number(shown), total: number(total) }) : t("Showing {shown} of {total} pieces.", { shown: number(shown), total: number(total) })}{" "}
          <Button onClick={() => onPortion({ from, to: to + PAGE * 2 })}>{t("Show more")}</Button>
        </p>
      ) : null}
    </>
  );
}
