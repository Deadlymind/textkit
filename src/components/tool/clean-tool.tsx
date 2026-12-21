"use client";

import { t } from "@/i18n";
import { statistic } from "./presentation";
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { defaultCleanOptions, type CleanOptions } from "@/lib/text/clean";
import { Check, Field, OptionGroup, Options, Segmented } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, OutputPanel } from "./panels";
import { messySample } from "./samples";
import { useWorkingText } from "./text-store";

const allOff: CleanOptions = {
  stripHtml: false,
  removeInvisible: false,
  normalizeQuotes: false,
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
  collapseSpaces: false,
  trimLines: false,
  collapseBlankLines: false,
};

export function CleanTool() {
  const [text, setText] = useWorkingText();
  const [options, setOptions] = useState<CleanOptions>(defaultCleanOptions);
  const set = (patch: Partial<CleanOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const job = useMemo(() => ({ tool: "clean" as const, text, options }), [text, options]);
  const { result, pending, error } = useJob(job);
  const done = (result?.steps ?? []).filter((step) => step.count > 0);
  const summary =
    text.length === 0 || !result
      ? null
      : result.steps.length === 0
        ? t("Nothing is switched on, so the text is unchanged.")
        : done.length === 0
          ? t("Already clean: none of the chosen fixes found anything to change.")
          : done.map((step) => statistic(step.label, step.count)).join(" · ");

  return (
    <div className="flex flex-col gap-4">
      <Options>
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          <OptionGroup title="Markup and hidden characters">
            <Check checked={options.stripHtml} onChange={(stripHtml) => set({ stripHtml })} label="Strip HTML tags" hint="Keeps the text and decodes &amp;amp; style entities." />
            <Check
              checked={options.removeInvisible}
              onChange={(removeInvisible) => set({ removeInvisible })}
              label="Remove zero-width and non-printing characters"
              hint="Also turns non-breaking spaces into normal ones."
            />
            <Check checked={options.stripEmoji} onChange={(stripEmoji) => set({ stripEmoji })} label="Strip emoji" />
          </OptionGroup>
          <OptionGroup title="Punctuation and letters">
            <Check checked={options.normalizeQuotes} onChange={(normalizeQuotes) => set({ normalizeQuotes })} label="Straighten curly quotes" hint="“ ” ‘ ’ become &quot; and '." />
            <Check checked={options.normalizeDashes} onChange={(normalizeDashes) => set({ normalizeDashes })} label="Normalise dashes and ellipses" hint="– and — become -, … becomes three dots." />
            <Check checked={options.removeAccents} onChange={(removeAccents) => set({ removeAccents })} label="Remove accents" hint="é → e, ñ → n, ß → ss." />
          </OptionGroup>
          <OptionGroup title="Line breaks">
            <Field label="Line breaks">
              {() => (
                <Segmented
                  label="Line breaks"
                  value={options.lineBreaks}
                  onChange={(lineBreaks) => set({ lineBreaks })}
                  options={[
                    { value: "keep", label: "Keep" },
                    { value: "unwrap", label: "Fix hard wraps", title: "Rejoin lines inside each paragraph" },
                    { value: "remove", label: "Remove all", title: "Put everything on one line" },
                  ]}
                />
              )}
            </Field>
            <p className="text-xs text-muted-foreground">
              {options.lineBreaks === "unwrap"
                ? "Lines inside a paragraph are joined; blank lines and list items still start a new line."
                : options.lineBreaks === "remove"
                  ? "Every line break becomes a single space."
                  : "Line breaks are left where they are."}
            </p>
            <Check checked={options.collapseBlankLines} disabled={options.lineBreaks === "remove"} onChange={(collapseBlankLines) => set({ collapseBlankLines })} label="Allow one blank line at most" />
          </OptionGroup>
          <OptionGroup title="Spaces">
            <Check checked={options.collapseSpaces} onChange={(collapseSpaces) => set({ collapseSpaces })} label="Collapse repeated spaces and tabs" />
            <Check checked={options.trimLines} onChange={(trimLines) => set({ trimLines })} label="Trim the start and end of each line" />
            <div className="flex flex-wrap gap-1 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setOptions({ ...allOff, stripHtml: true, removeInvisible: true, normalizeQuotes: true, normalizeDashes: true, lineBreaks: "unwrap", collapseSpaces: true, trimLines: true, collapseBlankLines: true })}>
                Fix everything
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setOptions(allOff)}>
                <RotateCcw /> All off
              </Button>
            </div>
          </OptionGroup>
        </div>
      </Options>
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel label="Messy text" value={text} onChange={setText} sample={messySample} />
        <OutputPanel label="Clean text" value={result?.output ?? ""} pending={pending} error={error} filename="textkit-clean.txt" current="text-cleaner" summary={summary} />
      </div>
    </div>
  );
}
