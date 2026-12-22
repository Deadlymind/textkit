"use client";

import { Check, Choice, Group, NumberBox, TextBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import { number } from "@/lib/presentation";
import { repeatLimits } from "@/lib/text/transform";
import s from "./options.module.css";
import type { PanelProps } from "./types";

export function ReversePanel({ options, onChange }: PanelProps<"reverse">) {
  return (
    <div className={s.panel}>
      <Choice
        label={t("What to reverse")}
        columns={1}
        value={options.by}
        onChange={(by) => onChange({ by })}
        options={[
          { value: "characters", label: t("All characters"), hint: t("abc def → fed cba") },
          { value: "each-line", label: t("Characters in each line"), hint: t("Lines stay in order") },
          { value: "words", label: t("Word order"), hint: t("one two three → three two one") },
          { value: "lines", label: t("Line order"), hint: t("Last line first") },
        ]}
      />
    </div>
  );
}

export function RepeatPanel({ options, onChange, result }: PanelProps<"repeat">) {
  const cut = result && result.times < options.times;
  return (
    <div className={s.panel}>
      <NumberBox label={t("Number of copies")} value={options.times} min={1} max={repeatLimits.times} onChange={(times) => onChange({ times })} />
      <TextBox label={t("Put between copies")} value={options.separator} onChange={(separator) => onChange({ separator })} placeholder={t("Nothing")} even />
      <p className={s.about}>{t("\\n is a line break")}</p>
      {cut ? <p className={s.warning}>{t("Stopped at {n} repeats to keep the result under 10 million characters.", { n: number(result.times) })}</p> : null}
    </div>
  );
}

export function TruncatePanel({ options, onChange }: PanelProps<"truncate">) {
  return (
    <div className={s.panel}>
      <Choice
        label={t("Counted in")}
        value={options.unit}
        onChange={(unit) => onChange({ unit, limit: unit === "words" ? 20 : 100 })}
        options={[
          { value: "characters", label: t("Characters") },
          { value: "words", label: t("Words") },
        ]}
      />
      <div className={s.pair}>
        <NumberBox label={t("Keep at most")} value={options.limit} min={0} max={10_000_000} onChange={(limit) => onChange({ limit })} />
        <TextBox label={t("End with")} value={options.ellipsis} onChange={(ellipsis) => onChange({ ellipsis })} placeholder={t("Nothing")} />
      </div>
      <Group title={t("How to cut")}>
        <Check label={t("Shorten each line separately")} checked={options.perLine} onChange={(perLine) => onChange({ perLine })} />
        <Check label={t("Do not cut words in half")} checked={options.wordBoundary || options.unit === "words"} disabled={options.unit === "words"} onChange={(wordBoundary) => onChange({ wordBoundary })} />
        <Check label={t("Count the ending towards the limit")} checked={options.countEllipsis && options.unit !== "words"} disabled={options.unit === "words"} onChange={(countEllipsis) => onChange({ countEllipsis })} />
      </Group>
    </div>
  );
}

const widths = ["40", "72", "80", "100", "120"] as const;

export function WrapPanel({ options, onChange }: PanelProps<"wrap">) {
  return (
    <div className={s.panel}>
      <NumberBox label={t("Wrap at column")} value={options.width} min={1} max={10_000} onChange={(width) => onChange({ width })} />
      <Choice label={t("Common widths")} value={String(options.width)} options={widths.map((value) => ({ value: value as string, label: value }))} onChange={(width) => onChange({ width: Number(width) })} />
      <Check label={t("Split words longer than a line")} checked={options.breakLongWords} onChange={(breakLongWords) => onChange({ breakLongWords })} />
    </div>
  );
}
