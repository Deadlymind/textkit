"use client";

import { Check, Choice, Group, Pick } from "@/components/ui/fields";
import { t } from "@/i18n";
import type { ExtractKind } from "@/lib/text/extract";
import s from "./options.module.css";
import type { PanelProps } from "./types";

const kinds: { value: ExtractKind; label: string }[] = [
  { value: "emails", label: "Emails" },
  { value: "urls", label: "URLs" },
  { value: "numbers", label: "Numbers" },
  { value: "hashtags", label: "Hashtags" },
  { value: "mentions", label: "Mentions" },
];
const separators = [
  { value: "\\n", label: "New line" },
  { value: ", ", label: "Comma" },
  { value: "; ", label: "Semicolon" },
  { value: " ", label: "Space" },
  { value: "\\t", label: "Tab" },
];

export function ExtractPanel({ options, onChange }: PanelProps<"extract">) {
  return (
    <div className={s.panel}>
      <Choice label={t("Pull out all")} columns={3} value={options.kind} options={kinds.map(({ value, label }) => ({ value, label: t(label) }))} onChange={(kind) => onChange({ kind })} />
      <Group title={t("The list")}>
        <Check label={t("Remove duplicates")} checked={options.unique} onChange={(unique) => onChange({ unique })}>
          <Check label={t("Ignore capital letters")} checked={options.ignoreCase} onChange={(ignoreCase) => onChange({ ignoreCase })} />
        </Check>
        <Check label={options.kind === "numbers" ? t("Sort by value") : t("Sort A → Z")} checked={options.sort} onChange={(sort) => onChange({ sort })} />
        <Pick label={t("Separate the results with")} value={options.separator} options={separators.map(({ value, label }) => ({ value, label: t(label) }))} onChange={(separator) => onChange({ separator })} />
      </Group>
    </div>
  );
}
