"use client";

import { Check, Group, TextBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import { diagnostic } from "@/lib/presentation";
import s from "./options.module.css";
import type { PanelProps } from "./types";

export function ReplacePanel({ options, onChange, result }: PanelProps<"replace">) {
  return (
    <div className={s.panel}>
      <TextBox
        label={options.regex ? t("Find (regular expression)") : t("Find")}
        value={options.find}
        onChange={(find) => onChange({ find })}
        placeholder={options.regex ? "(\\d{4})-(\\d{2})-(\\d{2})" : t("Text to look for")}
        error={result?.error ? `${t("Pattern error:")} ${diagnostic(result.error, "Invalid regular expression")}` : undefined}
        even={options.regex}
      />
      <TextBox label={t("Replace with")} value={options.replace} onChange={(replace) => onChange({ replace })} placeholder={options.regex ? "$3/$2/$1" : t("Leave empty to delete the matches")} even={options.regex} />
      <Group title={t("How to search")}>
        <Check label={t("Match case")} checked={options.caseSensitive} onChange={(caseSensitive) => onChange({ caseSensitive })} />
        <Check label={t("Whole words only")} checked={options.wholeWord} onChange={(wholeWord) => onChange({ wholeWord })} />
        <Check label={t("Regular expression")} hint={t("Groups in brackets come back as $1, $2 and so on.")} checked={options.regex} onChange={(regex) => onChange({ regex })} />
        <Check label={t("Read \\n and \\t as line break and tab")} hint={options.regex ? t("A regular expression does that by itself.") : undefined} checked={options.regex || options.escapes} disabled={options.regex} onChange={(escapes) => onChange({ escapes })} />
      </Group>
    </div>
  );
}
