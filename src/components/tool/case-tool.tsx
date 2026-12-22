"use client";

import { useCallback, useMemo, useState } from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { t } from "@/i18n";
import { caseList, type CaseId } from "@/lib/text/case";
import { Options } from "./controls";
import { useJob } from "./engine-client";
import { InputPanel, OutputPanel } from "./panels";
import { proseSample } from "./samples";
import { useWorkingText } from "./text-store";
import { UrlParam, writeUrlParam } from "./url-param";

export function CaseTool() {
  const [text, setText] = useWorkingText();
  const [id, setId] = useState<CaseId>("title");
  const job = useMemo(() => ({ tool: "case" as const, text, id }), [text, id]);
  const { result, pending, error } = useJob(job);
  const fromUrl = useCallback((value: string) => {
    if (caseList.some((c) => c.id === value)) setId(value as CaseId);
  }, []);
  const info = caseList.find((c) => c.id === id);

  return (
    <div className="flex flex-col gap-4">
      <UrlParam name="case" onValue={fromUrl} />
      <Options>
        <ToggleGroupPrimitive.Root
          type="single"
          value={id}
          onValueChange={(next) => {
            if (!next) return;
            setId(next as CaseId);
            writeUrlParam("case", next);
          }}
          aria-label="Case style"
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7"
        >
          {caseList.map((c) => (
            <ToggleGroupPrimitive.Item
              key={c.id}
              value={c.id}
              translate="no"
              title={t(c.hint)}
              className="min-w-0 rounded-lg border bg-background px-2.5 py-2 text-start font-mono text-[13px] [overflow-wrap:anywhere] outline-none transition-colors hover:border-brand/50 hover:bg-brand-soft/40 focus-visible:ring-2 focus-visible:ring-ring data-[state=on]:border-brand data-[state=on]:bg-brand-soft data-[state=on]:font-semibold dark:bg-input/20"
            >
              {t(c.label)}
            </ToggleGroupPrimitive.Item>
          ))}
        </ToggleGroupPrimitive.Root>
        {info ? (
          <p translate="no" className="mt-3 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{t(info.name)}</span> · {t(info.hint)}
          </p>
        ) : null}
      </Options>
      <div className="grid gap-4 lg:grid-cols-2">
        <InputPanel value={text} onChange={setText} sample={proseSample} />
        <OutputPanel value={result?.output ?? ""} pending={pending} error={error} filename={`textkit-${id}-case.txt`} current="case-converter" />
      </div>
    </div>
  );
}
