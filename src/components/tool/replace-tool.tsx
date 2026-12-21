"use client";

import { locale, t } from "@/i18n";
import { diagnostic, number, statistic } from "./presentation";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { defaultReplaceOptions, type ReplaceOptions } from "@/lib/text/replace";
import { Check, Options, TextField } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, OutputPanel, Panel } from "./panels";
import { replaceSample } from "./samples";
import { useWorkingText } from "./text-store";

export function ReplaceTool() {
  const [text, setText] = useWorkingText();
  const [options, setOptions] = useState<ReplaceOptions>(defaultReplaceOptions);
  const set = (patch: Partial<ReplaceOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const job = useMemo(() => ({ tool: "replace" as const, text, options }), [text, options]);
  const { result, pending, error } = useJob(job);
  const patternError = result?.error;
  const count = result?.count ?? 0;
  const searching = options.find.length > 0 && text.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <Options>
        <div className="grid gap-3 md:grid-cols-2">
          <TextField
            label={options.regex ? "Find (regular expression)" : "Find"}
            value={options.find}
            onChange={(find) => set({ find })}
            placeholder={options.regex ? "(\\d{4})-(\\d{2})-(\\d{2})" : "Text to look for"}
            invalid={Boolean(patternError)}
            hint={patternError ? <span className="text-destructive">Pattern error: <span translate="no">{diagnostic(patternError, "Invalid regular expression")}</span></span> : undefined}
          />
          <TextField
            label="Replace with"
            value={options.replace}
            onChange={(replace) => set({ replace })}
            placeholder={options.regex ? "$3/$2/$1" : "Leave empty to delete the matches"}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <Check checked={options.regex} onChange={(regex) => set({ regex })} label="Regular expression" />
          <Check checked={options.caseSensitive} onChange={(caseSensitive) => set({ caseSensitive })} label="Match case" />
          <Check checked={options.wholeWord} onChange={(wholeWord) => set({ wholeWord })} label="Whole words only" />
          <Check
            checked={options.regex || options.escapes}
            disabled={options.regex}
            onChange={(escapes) => set({ escapes })}
            label={
              <>
                Read <code className="font-mono text-[13px]">\n</code> and <code className="font-mono text-[13px]">\t</code> as line break and tab
              </>
            }
          />
        </div>
      </Options>

      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel value={text} onChange={setText} sample={replaceSample} />
        <OutputPanel
          value={result?.output ?? ""}
          pending={pending}
          error={error}
          filename="textkit-replaced.txt"
          current="find-replace"
          summary={searching && !patternError ? (locale() === "en" ? `${number(count)} match${count === 1 ? "" : "es"} replaced` : statistic("Matches replaced", count)) : null}
        />
      </div>

      <Panel
        label={
          <>
            Matches{searching && !patternError ? ` · ${number(count)}` : ""}
          </>
        }
        footer={result && count > result.matches.length ? <span translate="no">{t("Showing the first {shown} of {total} matches. All of them are replaced in the result.", { shown: number(result.matches.length), total: number(count) })}</span> : null}
      >
        {result && result.matches.length > 0 ? (
          <ol className="max-h-96 divide-y divide-border/60 overflow-auto">
            {result.matches.map((match, index) => (
              <li key={index} className="flex items-baseline gap-3 px-3 py-1.5">
                <span className="tabular w-14 shrink-0 font-mono text-xs text-muted-foreground">
                  <span className="sr-only">Line </span>
                  <span aria-hidden="true">L</span>
                  {number(match.line)}
                </span>
                <span dir="auto" translate="no" className="min-w-0 flex-1 font-mono text-[13px] leading-relaxed break-all whitespace-pre-wrap">
                  <span className="text-muted-foreground">{match.before}</span>
                  <del className="rounded-sm bg-del-strong/70 px-0.5 text-foreground decoration-del/70">{match.match || "∅"}</del>
                  <ArrowRight className="mx-1 inline size-3 rtl:rotate-180 text-muted-foreground" aria-label={t("becomes")} />
                  <ins className="rounded-sm bg-add-strong/70 px-0.5 text-foreground no-underline">{match.replacement || "∅"}</ins>
                  <span className="text-muted-foreground">{match.after}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            {patternError
              ? "Fix the pattern to see its matches."
              : !searching
                ? "Type something to find and each match is listed here with the text around it."
                : pending
                  ? "Searching…"
                  : "No matches. Check the spelling, or switch off “Match case” and “Whole words only”."}
          </p>
        )}
      </Panel>
    </div>
  );
}
