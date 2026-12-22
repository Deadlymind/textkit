"use client";

import { t } from "@/i18n";
import { number } from "./presentation";
import { useCallback, useMemo, useState } from "react";
import type { Job } from "@/lib/text/engine";
import { LocalizedCopy } from "@/components/localized-copy";
import { defaultTruncateOptions, defaultWrapOptions, repeatLimits, type ReverseBy, type TruncateOptions, type WrapOptions } from "@/lib/text/transform";
import { Check, Field, NumberField, Options, Segmented, TextField } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, OutputPanel } from "./panels";
import { proseSample } from "./samples";
import { useWorkingText } from "./text-store";
import { UrlParam, writeUrlParam } from "./url-param";

type Mode = "reverse" | "repeat" | "truncate" | "wrap";
const modes: { value: Mode; label: string }[] = [
  { value: "reverse", label: "Reverse" },
  { value: "repeat", label: "Repeat" },
  { value: "truncate", label: "Truncate" },
  { value: "wrap", label: "Wrap" },
];

export function TransformTool() {
  const [text, setText] = useWorkingText();
  const [mode, setMode] = useState<Mode>("reverse");
  const [reverseBy, setReverseBy] = useState<ReverseBy>("characters");
  const [repeat, setRepeat] = useState({ times: 3, separator: "\\n" });
  const [truncate, setTruncate] = useState<TruncateOptions>(defaultTruncateOptions);
  const [wrap, setWrap] = useState<WrapOptions>(defaultWrapOptions);
  const fromUrl = useCallback((value: string) => {
    if (modes.some((m) => m.value === value)) setMode(value as Mode);
  }, []);

  const job = useMemo<Extract<Job, { tool: "reverse" | "repeat" | "truncate" | "wrap" }>>(() => {
    if (mode === "reverse") return { tool: "reverse", text, by: reverseBy };
    if (mode === "repeat") return { tool: "repeat", text, times: repeat.times, separator: repeat.separator };
    if (mode === "truncate") return { tool: "truncate", text, options: truncate };
    return { tool: "wrap", text, options: wrap };
  }, [mode, text, reverseBy, repeat, truncate, wrap]);
  const { result, pending, error } = useJob(job);

  return (
    <div className="flex flex-col gap-4">
      <UrlParam name="mode" onValue={fromUrl} />
      <Options>
        <Segmented
          label="Transform"
          value={mode}
          onChange={(next) => {
            setMode(next);
            writeUrlParam("mode", next);
          }}
          options={modes}
        />
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
          {mode === "reverse" ? (
            <Field label="Reverse">
              {() => (
                <Segmented
                  label="What to reverse"
                  value={reverseBy}
                  onChange={setReverseBy}
                  options={[
                    { value: "characters", label: "All characters", title: "abc def → fed cba" },
                    { value: "each-line", label: "Characters in each line", title: "Lines stay in order" },
                    { value: "words", label: "Word order", title: "one two three → three two one" },
                    { value: "lines", label: "Line order", title: "Last line first" },
                  ]}
                />
              )}
            </Field>
          ) : null}
          {mode === "repeat" ? (
            <>
              <NumberField className="w-32" label="Number of copies" value={repeat.times} min={1} max={repeatLimits.times} onChange={(times) => setRepeat((o) => ({ ...o, times }))} />
              <TextField className="w-40" label="Put between copies" value={repeat.separator} onChange={(separator) => setRepeat((o) => ({ ...o, separator }))} placeholder="Nothing" hint={<LocalizedCopy text="\n is a line break" />} />
            </>
          ) : null}
          {mode === "truncate" ? (
            <>
              <NumberField className="w-28" label="Keep at most" value={truncate.limit} min={0} max={10_000_000} onChange={(limit) => setTruncate((o) => ({ ...o, limit }))} />
              <Field label="Counted in">
                {() => (
                  <Segmented
                    label="Unit"
                    value={truncate.unit}
                    onChange={(unit) => setTruncate((o) => ({ ...o, unit, limit: unit === "words" ? 20 : 100 }))}
                    options={[
                      { value: "characters", label: "Characters" },
                      { value: "words", label: "Words" },
                    ]}
                  />
                )}
              </Field>
              <TextField className="w-28" label="End with" value={truncate.ellipsis} onChange={(ellipsis) => setTruncate((o) => ({ ...o, ellipsis }))} placeholder="Nothing" />
              <div className="grid gap-x-6 gap-y-2 pb-1 sm:grid-cols-2">
                <Check checked={truncate.perLine} onChange={(perLine) => setTruncate((o) => ({ ...o, perLine }))} label="Shorten each line separately" />
                <Check checked={truncate.wordBoundary} disabled={truncate.unit === "words"} onChange={(wordBoundary) => setTruncate((o) => ({ ...o, wordBoundary }))} label="Do not cut words in half" />
                <Check checked={truncate.countEllipsis} disabled={truncate.unit === "words"} onChange={(countEllipsis) => setTruncate((o) => ({ ...o, countEllipsis }))} label="Count the ending towards the limit" />
              </div>
            </>
          ) : null}
          {mode === "wrap" ? (
            <>
              <NumberField className="w-36" label="Wrap at column" value={wrap.width} min={1} max={10_000} onChange={(width) => setWrap((o) => ({ ...o, width }))} />
              <Field label="Common widths">
                {() => (
                  <Segmented
                    label="Common widths"
                    value={["40", "72", "80", "100", "120"].includes(String(wrap.width)) ? String(wrap.width) : "custom"}
                    onChange={(value) => {
                      if (value !== "custom") setWrap((o) => ({ ...o, width: Number(value) }));
                    }}
                    options={[
                      { value: "40", label: "40" },
                      { value: "72", label: "72" },
                      { value: "80", label: "80" },
                      { value: "100", label: "100" },
                      { value: "120", label: "120" },
                    ]}
                  />
                )}
              </Field>
              <div className="pb-1">
                <Check checked={wrap.breakLongWords} onChange={(breakLongWords) => setWrap((o) => ({ ...o, breakLongWords }))} label="Split words longer than a line" />
              </div>
            </>
          ) : null}
        </div>
      </Options>
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel value={text} onChange={setText} sample={proseSample} />
        <OutputPanel value={result?.output ?? ""} pending={pending} error={error} filename={`textkit-${mode}.txt`} current="text-transform" summary={result?.limitedRepeats === undefined ? null : t("Stopped at {n} repeats to keep the result under 10 million characters.", { n: number(result.limitedRepeats) })} />
      </div>
    </div>
  );
}
