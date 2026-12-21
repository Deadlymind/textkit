"use client";

import { locale, t } from "@/i18n";
import { useMemo, useState } from "react";
import { defaultCountOptions, lengthLimits, type CountOptions, type TextStats } from "@/lib/text/count";
import { cn } from "@/lib/utils";
import { Check, NumberField, Segmented } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, Panel, ResultActions, Working } from "./panels";
import { proseSample } from "./samples";
import { useWorkingText } from "./text-store";
import { diagnostic, duration, number, percent, statistic } from "./presentation";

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
    ["Size (UTF-8)", `${number(stats.bytes)} ${t("bytes")}`],
    ["Reading time", duration(stats.readingSeconds)],
    ["Speaking time", duration(stats.speakingSeconds)],
  ];
  const keywords = stats.keywords.slice(0, 15).map((k) => `  ${k.term}: ${number(k.count)} (${percent(k.percent, 1)})`);
  return [...rows.map(([label, value]) => statistic(label, value)), ...(keywords.length ? ["", t("Top keywords:"), ...keywords] : [])].join("\n");
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={cn("rounded-lg border bg-card px-3 py-2.5", accent && "border-brand/40 bg-brand-soft/50")}>
      <dt className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{label}</dt>
      <dd className="tabular mt-0.5 font-heading text-3xl leading-none">{value}</dd>
    </div>
  );
}

function LimitRow({ label, used, limit, note }: { label: string; used: number; limit: number; note?: string }) {
  const over = used > limit;
  const ratio = Math.min(1, used / limit);
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className={cn("tabular shrink-0 font-mono text-xs", over ? "font-medium text-destructive" : "text-muted-foreground")}>
          {number(used)} / {number(limit)}
          <span translate="no" className="sr-only"> ({t(over ? "{n} over the limit" : "{n} left", { n: number(Math.abs(used - limit)) })})</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn("h-full rounded-full", over ? "bg-destructive" : "bg-brand")} style={{ width: `${ratio * 100}%` }} />
      </div>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
    </li>
  );
}

export function CounterTool() {
  const [text, setText] = useWorkingText();
  const [options, setOptions] = useState<CountOptions>(defaultCountOptions);
  const job = useMemo(() => ({ tool: "count" as const, text, options }), [text, options]);
  const { result: stats, pending, error } = useJob(job);
  const set = (patch: Partial<CountOptions>) => setOptions((current) => ({ ...current, ...patch }));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="flex min-w-0 flex-col gap-4">
        {error ? <p translate="no" role="alert" className="text-sm text-destructive">{diagnostic(error)}</p> : null}
        <InputPanel value={text} onChange={setText} sample={proseSample} editorClassName="min-h-80 lg:min-h-[30rem]" className="flex-1" />
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <Panel
          label={
            <span className="inline-flex items-center gap-3">
              Counts <Working pending={pending} />
            </span>
          }
          actions={
            <ResultActions getText={() => (stats ? report(stats) : "")} filename="textkit-counts.txt" current="word-counter" disabled={!stats || text.length === 0} />
          }
        >
          <dl className="grid grid-cols-2 gap-2 p-3" aria-live="polite">
            <Stat label="Words" value={number(stats?.words ?? 0)} accent />
            <Stat label="Characters" value={number(stats?.characters ?? 0)} accent />
            <Stat label="No spaces" value={number(stats?.charactersNoSpaces ?? 0)} />
            <Stat label="Sentences" value={number(stats?.sentences ?? 0)} />
            <Stat label="Paragraphs" value={number(stats?.paragraphs ?? 0)} />
            <Stat label="Lines" value={number(stats?.lines ?? 0)} />
          </dl>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t px-3 py-3 text-sm">
            <dt className="text-muted-foreground">Unique words</dt>
            <dd className="tabular text-right font-mono text-[13px]">{number(stats?.uniqueWords ?? 0)}</dd>
            <dt className="text-muted-foreground">Average word length</dt>
            <dd className="tabular text-right font-mono text-[13px]">{number(stats?.averageWordLength ?? 0, 1)}</dd>
            <dt className="text-muted-foreground">Longest word</dt>
            <dd className="truncate text-right font-mono text-[13px]" translate="no" title={stats?.longestWord}>{stats?.longestWord || "–"}</dd>
            <dt className="text-muted-foreground">Size as UTF-8</dt>
            <dd translate="no" className="tabular text-right font-mono text-[13px]">{number(stats?.bytes ?? 0)} {t("bytes")}</dd>
          </dl>
        </Panel>

        <Panel label="Time">
          <div className="grid grid-cols-2 gap-3 p-3">
            <div>
              <div className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">Reading</div>
              <div translate="no" className="mt-0.5 font-heading text-2xl leading-tight">{duration(stats?.readingSeconds ?? 0)}</div>
            </div>
            <div>
              <div className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">Speaking</div>
              <div translate="no" className="mt-0.5 font-heading text-2xl leading-tight">{duration(stats?.speakingSeconds ?? 0)}</div>
            </div>
            <NumberField label="Reading speed (words/min)" value={options.readingWpm} min={50} max={1000} onChange={(readingWpm) => set({ readingWpm })} />
            <NumberField label="Speaking speed (words/min)" value={options.speakingWpm} min={50} max={400} onChange={(speakingWpm) => set({ speakingWpm })} />
          </div>
        </Panel>
      </div>

      <Panel label="Length limits" className="lg:col-span-1">
        <ul className="grid gap-x-6 gap-y-3 p-3 sm:grid-cols-2">
          {lengthLimits.map((limit) => (
            <LimitRow
              key={limit.id}
              label={limit.label}
              used={limit.measure === "x" ? (stats?.xLength ?? 0) : (stats?.characters ?? 0)}
              limit={limit.limit}
              note={limit.note}
            />
          ))}
          <li className="sm:col-span-2">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>Text message (SMS)</span>
              <span translate="no" className="tabular font-mono text-xs text-muted-foreground">
                {stats && stats.sms.segments > 0
                  ? `${number(stats.sms.units)} / ${number(stats.sms.segments * stats.sms.perSegment)} · ${locale() === "en" ? `${stats.sms.segments} message${stats.sms.segments === 1 ? "" : "s"}` : statistic("Messages", stats.sms.segments)}`
                  : `${number(0)} / ${number(160)}`}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats && stats.sms.encoding === "Unicode" && text.length > 0
                ? "This text needs Unicode (it has emoji or letters outside the basic SMS alphabet), so only 70 characters fit in one message."
                : "Fits the standard SMS alphabet: 160 characters in one message, 153 per part when it is split."}
            </p>
          </li>
        </ul>
      </Panel>

      <Panel
        label="Keyword density"
        actions={
          <Segmented
            label="Phrase length"
            value={String(options.keywordSize) as "1" | "2" | "3"}
            onChange={(size) => set({ keywordSize: Number(size) as 1 | 2 | 3 })}
            options={[
              { value: "1", label: "1 word" },
              { value: "2", label: "2 words" },
              { value: "3", label: "3 words" },
            ]}
          />
        }
        footer={<Check checked={options.excludeStopWords} onChange={(excludeStopWords) => set({ excludeStopWords })} label="Leave out common words (the, and, of…)" />}
      >
        {stats && stats.keywords.length > 0 ? (
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                <tr className="border-b">
                  <th scope="col" className="px-3 py-2 font-medium">{options.keywordSize === 1 ? "Word" : "Phrase"}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Count</th>
                  <th scope="col" className="w-2/5 px-3 py-2 font-medium">Share</th>
                </tr>
              </thead>
              <tbody>
                {stats.keywords.map((row) => (
                  <tr key={row.term} className="border-b border-border/60 last:border-0">
                    <td translate="no" className="max-w-0 truncate px-3 py-1.5 font-mono text-[13px]">{row.term}</td>
                    <td className="tabular px-3 py-1.5 text-right font-mono text-[13px]">{number(row.count)}</td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (row.percent / (stats.keywords[0]?.percent || 1)) * 100)}%` }} />
                        </div>
                        <span className="tabular w-12 text-right font-mono text-xs text-muted-foreground">{percent(row.percent, 1)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            {text.trim().length === 0
              ? "The most used words appear here once you add some text."
              : options.keywordSize === 1
                ? "No words to list yet."
                : "No phrase of this length is repeated in the text."}
          </p>
        )}
      </Panel>
    </div>
  );
}
