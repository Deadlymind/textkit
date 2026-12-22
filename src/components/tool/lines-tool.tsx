"use client";

import { locale, t } from "@/i18n";
import { number, statistic } from "./presentation";
import { useMemo, useState } from "react";
import { Dices, RotateCcw } from "lucide-react";
import { LocalizedCopy } from "@/components/localized-copy";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { defaultLineOptions, type LineOptions, type SortBy } from "@/lib/text/lines";
import { Check, Field, NumberField, OptionGroup, Options, Segmented, TextField } from "./controls";
import { useJob } from "./engine-client";
import { freshSeed } from "./io";
import { InputPanel, OutputPanel } from "./panels";
import { listSample } from "./samples";
import { useWorkingText } from "./text-store";

type SortChoice = "none" | "az" | "za" | "natural" | "natural-desc" | "short" | "long" | "num-asc" | "num-desc" | "shuffle";

const sortChoices: { value: SortChoice; label: string; by: SortBy; descending: boolean }[] = [
  { value: "none", label: "Keep the order", by: "none", descending: false },
  { value: "az", label: "A → Z", by: "alpha", descending: false },
  { value: "za", label: "Z → A", by: "alpha", descending: true },
  { value: "natural", label: "Natural (file2 before file10)", by: "natural", descending: false },
  { value: "natural-desc", label: "Natural, reversed", by: "natural", descending: true },
  { value: "short", label: "Shortest first", by: "length", descending: false },
  { value: "long", label: "Longest first", by: "length", descending: true },
  { value: "num-asc", label: "Numbers, smallest first", by: "numeric", descending: false },
  { value: "num-desc", label: "Numbers, largest first", by: "numeric", descending: true },
  { value: "shuffle", label: "Random shuffle", by: "shuffle", descending: false },
];

const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

export function LinesTool() {
  const [text, setText] = useWorkingText();
  const [options, setOptions] = useState<LineOptions>({ ...defaultLineOptions, trim: "both", removeEmpty: true, dedupe: true, dedupeIgnoreCase: true, sortBy: "alpha" });
  const set = (patch: Partial<LineOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const job = useMemo(() => ({ tool: "lines" as const, text, options }), [text, options]);
  const { result, pending, error } = useJob(job);
  const sortChoice = sortChoices.find((c) => c.by === options.sortBy && c.descending === options.sortDescending)?.value ?? "none";

  const summary = !result ? null : locale() !== "en" ? [
    t("Lines in: {input} · Lines out: {output}", { input: number(result.linesIn), output: number(result.linesOut) }),
    result.duplicatesRemoved ? statistic("Duplicates removed", result.duplicatesRemoved) : null,
    result.emptyRemoved ? statistic("Empty lines removed", result.emptyRemoved) : null,
  ].filter(Boolean).join(" · ") : [
    `${plural(result.linesIn, "line")} in, ${number(result.linesOut)} out`,
    result.duplicatesRemoved > 0 ? `${plural(result.duplicatesRemoved, "duplicate")} removed` : null,
    result.emptyRemoved > 0 ? `${plural(result.emptyRemoved, "empty line")} removed` : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-4">
      <Options>
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          <OptionGroup title="1 · Tidy">
            <Check
              checked={options.split}
              onChange={(split) => set({ split })}
              label="Split into lines first"
              hint="Turns “a, b, c” into one item per line."
            />
            {options.split ? <TextField label="Split at" value={options.splitDelimiter} onChange={(splitDelimiter) => set({ splitDelimiter })} placeholder="," /> : null}
            <Field label="Trim spaces">
              {() => (
                <Segmented
                  label="Trim spaces"
                  value={options.trim}
                  onChange={(trim) => set({ trim })}
                  options={[
                    { value: "none", label: "Off" },
                    { value: "both", label: "Both ends" },
                    { value: "start", label: "Start" },
                    { value: "end", label: "End" },
                  ]}
                />
              )}
            </Field>
            <Check checked={options.removeEmpty} onChange={(removeEmpty) => set({ removeEmpty })} label="Remove empty lines" />
          </OptionGroup>

          <OptionGroup title="2 · Duplicates">
            <Check checked={options.dedupe} onChange={(dedupe) => set({ dedupe })} label="Remove duplicate lines" />
            <Check checked={options.dedupeIgnoreCase} disabled={!options.dedupe} onChange={(dedupeIgnoreCase) => set({ dedupeIgnoreCase })} label="Ignore capital letters" />
            <Check
              checked={options.dedupeIgnoreWhitespace}
              disabled={!options.dedupe}
              onChange={(dedupeIgnoreWhitespace) => set({ dedupeIgnoreWhitespace })}
              label="Ignore extra spaces"
            />
            <Field label="When lines repeat, keep">
              {() => (
                <Segmented
                  label="Which copy to keep"
                  value={options.dedupeKeep}
                  onChange={(dedupeKeep) => set({ dedupeKeep })}
                  options={[
                    { value: "first", label: "The first" },
                    { value: "last", label: "The last" },
                  ]}
                />
              )}
            </Field>
          </OptionGroup>

          <OptionGroup title="3 · Order">
            <Field label="Sort">
              {(id) => (
                <Select
                  value={sortChoice}
                  onValueChange={(value) => {
                    const choice = sortChoices.find((c) => c.value === value);
                    if (choice) set({ sortBy: choice.by, sortDescending: choice.descending });
                  }}
                >
                  <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortChoices.map((choice) => (
                      <SelectItem key={choice.value} value={choice.value}>
                        {choice.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            {options.sortBy === "shuffle" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => set({ seed: freshSeed() })}>
                <Dices /> Shuffle again
              </Button>
            ) : (
              <Check
                checked={options.sortIgnoreCase}
                disabled={options.sortBy !== "alpha" && options.sortBy !== "natural"}
                onChange={(sortIgnoreCase) => set({ sortIgnoreCase })}
                label="Ignore capital letters"
              />
            )}
            <Check checked={options.reverse} onChange={(reverse) => set({ reverse })} label="Reverse the order" hint="Last line first, after any sorting." />
          </OptionGroup>

          <OptionGroup title="4 · Add and join">
            <div className="grid grid-cols-2 gap-2">
              <TextField label="Prefix" value={options.prefix} onChange={(prefix) => set({ prefix })} placeholder="Nothing" />
              <TextField label="Suffix" value={options.suffix} onChange={(suffix) => set({ suffix })} placeholder="Nothing" />
            </div>
            <Check checked={options.number} onChange={(number) => set({ number })} label="Number the lines" />
            {options.number ? (
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="Start at" value={options.numberStart} min={-1_000_000} max={1_000_000_000} onChange={(numberStart) => set({ numberStart })} />
                <TextField label="Then" value={options.numberSeparator} onChange={(numberSeparator) => set({ numberSeparator })} placeholder=". " />
                <Check className="col-span-2" checked={options.numberPad} onChange={(numberPad) => set({ numberPad })} label="Pad with zeros (01, 02…)" />
              </div>
            ) : null}
            <Check checked={options.join} onChange={(join) => set({ join })} label="Join into one line" />
            {options.join ? <TextField label="Join with" value={options.joinDelimiter} onChange={(joinDelimiter) => set({ joinDelimiter })} placeholder=", " /> : null}
          </OptionGroup>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <p className="text-xs text-muted-foreground">
            <LocalizedCopy text="Steps run in order, 1 to 4. In the text boxes, \n means a line break and \t a tab." />
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOptions(defaultLineOptions)}>
            <RotateCcw /> Switch everything off
          </Button>
        </div>
      </Options>
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel label="Your lines" value={text} onChange={setText} sample={listSample} placeholder="One item per line. Type, paste, or drop a text file…" />
        <OutputPanel value={result?.output ?? ""} pending={pending} error={error} filename="textkit-lines.txt" current="line-tools" summary={text.length > 0 ? summary : null} />
      </div>
    </div>
  );
}
