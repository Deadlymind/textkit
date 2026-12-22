"use client";

import { Check, Choice, Group, NumberBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import s from "./options.module.css";
import type { PanelProps } from "./types";

export function SlugPanel({ options, onChange }: PanelProps<"slug">) {
  return (
    <div className={s.panel}>
      <Choice
        label={t("Join words with")}
        value={options.separator}
        onChange={(separator) => onChange({ separator })}
        options={[
          { value: "-", label: t("Hyphen -") },
          { value: "_", label: t("Underscore _") },
        ]}
      />
      <NumberBox label={t("Longest slug (0 = any)")} value={options.maxLength} min={0} max={500} onChange={(maxLength) => onChange({ maxLength })} />
      <Group title={t("Letters and words")}>
        <Check label={t("Lower case")} checked={options.lowercase} onChange={(lowercase) => onChange({ lowercase })} />
        <Check label={t("Only a–z and 0–9")} checked={options.asciiOnly} onChange={(asciiOnly) => onChange({ asciiOnly })} />
        <Check label={t("Drop small words (the, of…)")} checked={options.removeStopWords} onChange={(removeStopWords) => onChange({ removeStopWords })} />
      </Group>
    </div>
  );
}
