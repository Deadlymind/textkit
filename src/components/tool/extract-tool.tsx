"use client";

import { locale, t } from "@/i18n";
import { number, statistic } from "./presentation";
import { useCallback, useMemo, useState } from "react";
import { AtSign, Binary, Hash, Link2, Mail } from "lucide-react";
import { defaultExtractOptions, type ExtractKind, type ExtractOptions } from "@/lib/text/extract";
import { Check, Field, Options, Segmented } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, OutputPanel } from "./panels";
import { contactsSample } from "./samples";
import { useWorkingText } from "./text-store";
import { UrlParam, writeUrlParam } from "./url-param";

const kinds: { value: ExtractKind; label: React.ReactNode; noun: [string, string] }[] = [
  { value: "emails", label: <><Mail /> Emails</>, noun: ["email address", "email addresses"] },
  { value: "urls", label: <><Link2 /> URLs</>, noun: ["link", "links"] },
  { value: "numbers", label: <><Binary /> Numbers</>, noun: ["number", "numbers"] },
  { value: "hashtags", label: <><Hash /> Hashtags</>, noun: ["hashtag", "hashtags"] },
  { value: "mentions", label: <><AtSign /> Mentions</>, noun: ["mention", "mentions"] },
];

const separators = [
  { value: "\\n", label: "New line" },
  { value: ", ", label: "Comma" },
  { value: "; ", label: "Semicolon" },
  { value: " ", label: "Space" },
  { value: "\\t", label: "Tab" },
];

export function ExtractTool() {
  const [text, setText] = useWorkingText();
  const [options, setOptions] = useState<ExtractOptions>(defaultExtractOptions);
  const set = (patch: Partial<ExtractOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const job = useMemo(() => ({ tool: "extract" as const, text, options }), [text, options]);
  const { result, pending, error } = useJob(job);
  const fromUrl = useCallback((value: string) => {
    if (kinds.some((k) => k.value === value)) setOptions((current) => ({ ...current, kind: value as ExtractKind }));
  }, []);
  const noun = kinds.find((k) => k.value === options.kind)?.noun ?? ["match", "matches"];

  let summary: string | null = null;
  if (result && text.length > 0) {
    const label = { emails: "Emails", urls: "URLs", numbers: "Numbers", hashtags: "Hashtags", mentions: "Mentions" }[options.kind];
    const found = locale() === "en"
      ? `${number(result.total)} ${noun[result.total === 1 ? 0 : 1]} found`
      : statistic(label, result.total);
    const unique = options.unique && result.items.length !== result.total;
    summary = result.total === 0 ? t(`No ${noun[1]} found in this text.`) : unique
      ? `${found}, ${t("{n} unique", { n: number(result.items.length) })}` : found;
  }

  return (
    <div className="flex flex-col gap-4">
      <UrlParam name="type" onValue={fromUrl} />
      <Options>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <Field label="Pull out all">
            {() => (
              <Segmented
                label="What to extract"
                value={options.kind}
                onChange={(kind) => {
                  set({ kind });
                  writeUrlParam("type", kind);
                }}
                options={kinds}
              />
            )}
          </Field>
          <Field label="Separate the results with">
            {() => <Segmented label="Separator" value={options.separator} onChange={(separator) => set({ separator })} options={separators} />}
          </Field>
          <div className="flex flex-wrap gap-x-6 gap-y-2 pb-1">
            <Check checked={options.unique} onChange={(unique) => set({ unique })} label="Remove duplicates" />
            <Check checked={options.ignoreCase} disabled={!options.unique} onChange={(ignoreCase) => set({ ignoreCase })} label="Ignore capital letters" />
            <Check checked={options.sort} onChange={(sort) => set({ sort })} label={options.kind === "numbers" ? "Sort by value" : "Sort A → Z"} />
          </div>
        </div>
      </Options>
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel label="Text to search" value={text} onChange={setText} sample={contactsSample} />
        <OutputPanel label="Found" value={result?.output ?? ""} pending={pending} error={error} filename={`textkit-${options.kind}.txt`} current="text-extractor" summary={summary} placeholder="Everything that matches is listed here." />
      </div>
    </div>
  );
}
