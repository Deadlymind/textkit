"use client";

import { Check, Group } from "@/components/ui/fields";
import { t } from "@/i18n";
import { hiddenWords } from "@/lib/describe";
import { hiddenKinds, type HiddenKind } from "@/lib/text/hidden";
import s from "./options.module.css";
import type { PanelProps } from "./types";

const hints: Record<HiddenKind, string> = {
  zeroWidth: "Joiners, soft hyphens, byte order marks. They are removed.",
  spaces: "Non-breaking, thin and wide ones become a plain space.",
  controls: "Leftovers from old programs. They are removed.",
  direction: "Marks that turn the reading direction around. They are removed.",
  lookAlikes: "A Cyrillic а in an English word becomes a real a.",
  styled: "𝗕𝗼𝗹𝗱 and Ｗｉｄｅ letters become plain ones, so that search and screen readers find them.",
};

export function HiddenPanel({ options, onChange, result }: PanelProps<"hidden">) {
  const count = (kind: HiddenKind) => result?.rows.filter((row) => row.kind === kind).reduce((sum, row) => sum + row.count, 0);
  return (
    <div className={s.panel}>
      <Group title={t("Take care of")}>
        {hiddenKinds.map((kind) => (
          <Check key={kind} label={t(hiddenWords[kind])} hint={t(hints[kind])} count={count(kind)} checked={options[kind]} onChange={(on) => onChange({ [kind]: on })} />
        ))}
      </Group>
      <Group title={t("Leave alone")}>
        <Check
          label={t("What belongs there")}
          hint={t("The gap in 10 kg and « oui », wide signs in Japanese, direction marks in Arabic.")}
          checked={options.keepTypography}
          onChange={(keepTypography) => onChange({ keepTypography })}
        />
      </Group>
    </div>
  );
}
