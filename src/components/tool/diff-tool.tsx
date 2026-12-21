"use client";

import { locale, t } from "@/i18n";
import { diagnostic, number, percent, statistic } from "./presentation";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, Columns2, Rows2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { defaultDiffOptions, formatDiff, type DiffOptions, type DiffPart, type DiffResult, type DiffRow } from "@/lib/text/diff";
import { cn } from "@/lib/utils";
import { Check, Options, Segmented } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, Panel, ResultActions, Working } from "./panels";
import { diffSampleChanged, diffSampleOriginal } from "./samples";
import { useCompareText, useWorkingText } from "./text-store";

type View = "split" | "inline";

const PAGE = 1500;
function marker(count: number, unit: "line" | "char") {
  if (locale() === "en") return unit === "char" ? `${number(count)} unchanged characters` : `${number(count)} unchanged line${count === 1 ? "" : "s"}`;
  return statistic(unit === "char" ? "Unchanged characters" : "Unchanged lines", count);
}

const delMark = "rounded-[3px] bg-del-strong text-foreground decoration-transparent";
const insMark = "rounded-[3px] bg-add-strong text-foreground no-underline";

/** One side of a changed line, with the words that differ picked out. */
function Detail({ parts, side, fallback }: { parts: DiffPart[] | undefined; side: "a" | "b"; fallback: string }) {
  if (!parts) return <>{fallback}</>;
  return (
    <>
      {parts.map((part, i) => {
        if (part.t === 0) return <Fragment key={i}>{side === "a" ? part.a : (part.b ?? part.a)}</Fragment>;
        if (part.t === -1) return side === "a" ? <del key={i} className={delMark}>{part.a}</del> : null;
        return side === "b" ? <ins key={i} className={insMark}>{part.b}</ins> : null;
      })}
    </>
  );
}

const cell = "px-2 py-px align-top font-mono text-[13px] leading-[1.55] break-words whitespace-pre-wrap";
const gutter = "tabular w-11 select-none px-1.5 py-px text-right align-top font-mono text-[11px] leading-[1.75] text-muted-foreground/80";

function SkipRow({ count, span }: { count: number; span: number }) {
  return (
    <tr>
      <td translate="no" colSpan={span} className="border-y bg-muted/50 px-3 py-1 text-center font-mono text-xs text-muted-foreground">
        ⋯ {marker(count, "line")} ⋯
      </td>
    </tr>
  );
}

function SplitRows({ rows }: { rows: DiffRow[] }) {
  return (
    <table dir="ltr" className="w-full min-w-[40rem] table-fixed border-collapse">
      <caption className="sr-only">Line by line comparison, original on the left and changed text on the right</caption>
      <colgroup>
        <col className="w-11" />
        <col />
        <col className="w-11" />
        <col />
      </colgroup>
      <thead className="sr-only">
        <tr>
          <th scope="col">Original line</th>
          <th scope="col">Original text</th>
          <th scope="col">Changed line</th>
          <th scope="col">Changed text</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          if (row.t === "skip") return <SkipRow key={i} count={row.count} span={4} />;
          const hasA = row.t !== "insert";
          const hasB = row.t !== "delete";
          const changed = row.t !== "equal";
          return (
            <tr key={i}>
              <td className={cn(gutter, changed && hasA && "bg-del-soft text-del", !hasA && "bg-gap")}>{hasA ? number(row.an) : ""}</td>
              <td dir="auto" translate="no" className={cn(cell, changed && hasA && "bg-del-soft", !hasA && "bg-gap")}>
                {hasA ? <Detail parts={row.t === "change" ? row.parts : undefined} side="a" fallback={row.a} /> : null}
              </td>
              <td className={cn(gutter, "border-l", changed && hasB && "bg-add-soft text-add", !hasB && "bg-gap")}>{hasB ? number(row.bn) : ""}</td>
              <td dir="auto" translate="no" className={cn(cell, changed && hasB && "bg-add-soft", !hasB && "bg-gap")}>
                {hasB ? <Detail parts={row.t === "change" ? row.parts : undefined} side="b" fallback={row.b} /> : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function InlineRows({ rows }: { rows: DiffRow[] }) {
  const line = (key: string, kind: "equal" | "delete" | "insert", an: number | undefined, bn: number | undefined, content: ReactNode) => (
    <tr key={key}>
      <td className={cn(gutter, kind === "delete" && "bg-del-soft text-del", kind === "insert" && "bg-add-soft text-add")}>{an === undefined ? "" : number(an)}</td>
      <td className={cn(gutter, kind === "delete" && "bg-del-soft text-del", kind === "insert" && "bg-add-soft text-add")}>{bn === undefined ? "" : number(bn)}</td>
      <td className={cn("w-5 select-none py-px text-center font-mono text-[13px] leading-[1.55]", kind === "delete" && "bg-del-soft text-del", kind === "insert" && "bg-add-soft text-add")}>
        {kind === "delete" ? "−" : kind === "insert" ? "+" : ""}
        <span className="sr-only">{kind === "delete" ? "Removed" : kind === "insert" ? "Added" : ""}</span>
      </td>
      <td dir="auto" translate="no" className={cn(cell, kind === "delete" && "bg-del-soft", kind === "insert" && "bg-add-soft")}>{content}</td>
    </tr>
  );
  return (
    <table dir="ltr" className="w-full table-fixed border-collapse">
      <caption className="sr-only">Line by line comparison with removed and added lines in one column</caption>
      <colgroup>
        <col className="w-11" />
        <col className="w-11" />
        <col className="w-5" />
        <col />
      </colgroup>
      <tbody>
        {rows.map((row, i) => {
          if (row.t === "skip") return <SkipRow key={i} count={row.count} span={4} />;
          if (row.t === "equal") return line(`${i}`, "equal", row.an, row.bn, row.b);
          if (row.t === "delete") return line(`${i}`, "delete", row.an, undefined, row.a);
          if (row.t === "insert") return line(`${i}`, "insert", undefined, row.bn, row.b);
          return (
            <Fragment key={i}>
              {line(`${i}a`, "delete", row.an, undefined, <Detail parts={row.parts} side="a" fallback={row.a} />)}
              {line(`${i}b`, "insert", undefined, row.bn, <Detail parts={row.parts} side="b" fallback={row.b} />)}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

const flow = "p-3 font-mono text-[13px] leading-[1.7] break-words whitespace-pre-wrap";

function FlowParts({ parts, side }: { parts: DiffPart[]; side: "a" | "b" | "both" }) {
  return (
    <div dir="auto" translate="no" className={flow}>
      {parts.map((part, i) => {
        if (part.hiddenCharacters) return <Fragment key={i}>{`\n⋯ ${marker(part.hiddenCharacters, "char")} ⋯\n`}</Fragment>;
        if (part.t === 0) return <Fragment key={i}>{side === "a" ? part.a : (part.b ?? part.a)}</Fragment>;
        if (part.t === -1) return side !== "b" ? <del key={i} className={delMark}>{part.a}</del> : null;
        return side !== "a" ? <ins key={i} className={insMark}>{part.b}</ins> : null;
      })}
    </div>
  );
}

function DiffView({ result, view }: { result: DiffResult; view: View }) {
  const [shown, setShown] = useState(PAGE);
  const total = result.rows?.length ?? result.parts?.length ?? 0;
  const more =
    total > shown ? (
      <div className="flex items-center justify-center gap-3 border-t bg-muted/40 p-3 text-sm">
        <span translate="no" className="text-muted-foreground">
          {t(result.rows ? "Showing {shown} of {total} rows." : "Showing {shown} of {total} pieces.", { shown: number(shown), total: number(total) })}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE * 2)}>
          Show more
        </Button>
      </div>
    ) : null;

  if (result.rows) {
    const rows = result.rows.slice(0, shown);
    return (
      <>
        <div className="overflow-x-auto">{view === "split" ? <SplitRows rows={rows} /> : <InlineRows rows={rows} />}</div>
        {more}
      </>
    );
  }
  const parts = (result.parts ?? []).slice(0, shown);
  return (
    <>
      {view === "split" ? (
        <div className="grid md:grid-cols-2 md:divide-x">
          <div>
            <div className="border-b bg-muted/30 px-3 py-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">Original</div>
            <FlowParts parts={parts} side="a" />
          </div>
          <div className="border-t md:border-t-0">
            <div className="border-b bg-muted/30 px-3 py-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">Changed</div>
            <FlowParts parts={parts} side="b" />
          </div>
        </div>
      ) : (
        <FlowParts parts={parts} side="both" />
      )}
      {more}
    </>
  );
}

const units = { line: ["line", "lines"], word: ["word", "words"], char: ["character", "characters"] } as const;

export function DiffTool() {
  const [original, setOriginal] = useWorkingText();
  const [changed, setChanged] = useCompareText();
  const [options, setOptions] = useState<DiffOptions>(defaultDiffOptions);
  const [view, setView] = useState<View>("split");
  const set = (patch: Partial<DiffOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const job = useMemo(() => ({ tool: "diff" as const, a: original, b: changed, options }), [original, changed, options]);
  const { result, pending, error } = useJob(job);
  const bothEmpty = original.length === 0 && changed.length === 0;
  const unit = (n: number) => `${number(n)} ${units[options.mode][n === 1 ? 0 : 1]}`;
  const measurement = t({ line: "Lines", word: "Words", char: "Characters" }[options.mode]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel label="Original" value={original} onChange={setOriginal} placeholder="The first version. Type, paste, or drop a text file…" editorClassName="min-h-56" />
        <InputPanel label="Changed" value={changed} onChange={setChanged} placeholder="The second version…" editorClassName="min-h-56" />
      </div>

      <Options>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented
            label="Compare by"
            value={options.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { value: "line", label: "Lines" },
              { value: "word", label: "Words" },
              { value: "char", label: "Characters" },
            ]}
          />
          <Segmented
            label="Layout"
            value={view}
            onChange={setView}
            options={[
              { value: "split", label: <><Columns2 /> Side by side</> },
              { value: "inline", label: <><Rows2 /> Inline</> },
            ]}
          />
          <Check checked={options.ignoreCase} onChange={(ignoreCase) => set({ ignoreCase })} label="Ignore case" />
          <Check checked={options.ignoreWhitespace} onChange={(ignoreWhitespace) => set({ ignoreWhitespace })} label="Ignore whitespace" />
          <Check checked={options.collapse} onChange={(collapse) => set({ collapse })} label="Hide unchanged text" />
          <div className="ml-auto flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setOriginal(diffSampleOriginal, true);
                setChanged(diffSampleChanged, true);
              }}
            >
              Load a sample
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={bothEmpty}
              onClick={() => {
                setOriginal(changed);
                setChanged(original);
              }}
            >
              <ArrowLeftRight /> Swap
            </Button>
          </div>
        </div>
      </Options>

      <Panel
        label={
          <span className="inline-flex items-center gap-3">
            Differences <Working pending={pending} />
          </span>
        }
        actions={<ResultActions getText={() => (result ? formatDiff(result, marker) : "")} filename="textkit-diff.txt" current="text-diff" disabled={!result || bothEmpty} />}
        footer={
          error ? (
            <span translate="no" className="text-destructive">{diagnostic(error)}</span>
          ) : result && !bothEmpty ? (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-live="polite">
              {locale() !== "en" ? <span translate="no">{measurement}</span> : null}
              <span translate="no" className="font-medium text-add">+ {locale() === "en" ? `${unit(result.stats.added)} added` : statistic("Added", result.stats.added)}</span>
              <span translate="no" className="font-medium text-del">− {locale() === "en" ? `${unit(result.stats.removed)} removed` : statistic("Removed", result.stats.removed)}</span>
              <span translate="no">{locale() === "en" ? `${unit(result.stats.unchanged)} unchanged` : statistic("Unchanged", result.stats.unchanged)}</span>
              <span translate="no">{t("{percent} alike", { percent: percent(result.stats.similarity, result.stats.similarity === 100 ? 0 : 1) })}</span>
              {result.approximate ? <span>These texts are too different to line up in detail, so the middle is shown as one replaced block.</span> : null}
            </span>
          ) : null
        }
      >
        {bothEmpty || !result ? (
          <p className="p-3 text-sm text-muted-foreground">Add a text on each side to see what changed between them.</p>
        ) : result.identical ? (
          <p className="p-4 text-sm">
            <span className="font-medium text-add">No differences.</span>{" "}
            <span translate="no" className="text-muted-foreground">
              {t(options.ignoreCase || options.ignoreWhitespace ? "The two texts are the same with the current ignore settings." : "The two texts are the same.")}
            </span>
          </p>
        ) : (
          <DiffView key={`${options.mode}-${view}`} result={result} view={view} />
        )}
      </Panel>
    </div>
  );
}
