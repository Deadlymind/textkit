"use client";

import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Check, Choice, Group, NumberBox, Pick, TextBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import { defaultLineOptions, type CopyRange, type SortBy } from "@/lib/text/lines";
import s from "./options.module.css";
import { freshSeed, type PanelProps } from "./types";

const orders = [
  { value: "none", label: "Keep the order", by: "none", down: false },
  { value: "az", label: "A → Z", by: "alpha", down: false },
  { value: "za", label: "Z → A", by: "alpha", down: true },
  { value: "natural", label: "Natural (file2 before file10)", by: "natural", down: false },
  { value: "natural-down", label: "Natural, reversed", by: "natural", down: true },
  { value: "short", label: "Shortest first", by: "length", down: false },
  { value: "long", label: "Longest first", by: "length", down: true },
  { value: "small", label: "Numbers, smallest first", by: "numeric", down: false },
  { value: "large", label: "Numbers, largest first", by: "numeric", down: true },
  { value: "shuffle", label: "Random shuffle", by: "shuffle", down: false },
] as const satisfies readonly { value: string; label: string; by: SortBy; down: boolean }[];
type Order = (typeof orders)[number]["value"];

const ranges: readonly { value: CopyRange; label: string }[] = [
  { value: "text", label: "In the whole text" },
  { value: "block", label: "In the same list or paragraph" },
  { value: "next", label: "Right below each other" },
];

export function LinesPanel({ options, onChange, result }: PanelProps<"lines">) {
  const order = orders.find((entry) => entry.by === options.sortBy && entry.down === options.sortDescending) ?? orders.find((entry) => entry.by === options.sortBy) ?? orders[0];
  return (
    <div className={s.panel}>
      <Group title={t("Tidy")}>
        <Check label={t("Split into lines first")} hint={t("Turns “a, b, c” into one item per line.")} checked={options.split} onChange={(split) => onChange({ split })}>
          <TextBox label={t("Split at")} value={options.splitDelimiter} onChange={(splitDelimiter) => onChange({ splitDelimiter })} placeholder="," even />
        </Check>
        <Choice
          label={t("Trim spaces")}
          columns={2}
          value={options.trim}
          onChange={(trim) => onChange({ trim })}
          options={[
            { value: "none", label: t("Off") },
            { value: "both", label: t("Both ends") },
            { value: "start", label: t("Start") },
            { value: "end", label: t("End") },
          ]}
        />
        <Check label={t("Remove empty lines")} count={result?.emptyRemoved} checked={options.removeEmpty} onChange={(removeEmpty) => onChange({ removeEmpty })} />
      </Group>
      <Group title={t("Duplicates")}>
        <Check label={t("Remove duplicate lines")} count={result?.duplicatesRemoved} checked={options.dedupe} onChange={(dedupe) => onChange({ dedupe })}>
          <Check label={t("Ignore capital letters")} checked={options.dedupeIgnoreCase} onChange={(dedupeIgnoreCase) => onChange({ dedupeIgnoreCase })} />
          <Check label={t("Ignore extra spaces")} checked={options.dedupeIgnoreWhitespace} onChange={(dedupeIgnoreWhitespace) => onChange({ dedupeIgnoreWhitespace })} />
          <Pick label={t("Look for copies")} value={options.dedupeWithin} options={ranges.map(({ value, label }) => ({ value, label: t(label) }))} onChange={(dedupeWithin) => onChange({ dedupeWithin })} />
          <Choice
            label={t("When lines repeat, keep")}
            value={options.dedupeKeep}
            onChange={(dedupeKeep) => onChange({ dedupeKeep })}
            options={[
              { value: "first", label: t("The first") },
              { value: "last", label: t("The last") },
            ]}
          />
        </Check>
      </Group>
      <Group title={t("Order")}>
        <Pick
          label={t("Sort")}
          value={order.value}
          options={orders.map(({ value, label }) => ({ value, label: t(label) }))}
          onChange={(value: Order) => {
            const next = orders.find((entry) => entry.value === value);
            if (next) onChange({ sortBy: next.by, sortDescending: next.down });
          }}
        />
        {options.sortBy === "shuffle" ? (
          <Button icon={Dices} onClick={() => onChange({ seed: freshSeed() })}>
            {t("Shuffle again")}
          </Button>
        ) : options.sortBy === "alpha" || options.sortBy === "natural" ? (
          <Check label={t("Ignore capital letters")} checked={options.sortIgnoreCase} onChange={(sortIgnoreCase) => onChange({ sortIgnoreCase })} />
        ) : null}
        <Check label={t("Reverse the order")} hint={t("Last line first, after any sorting.")} checked={options.reverse} onChange={(reverse) => onChange({ reverse })} />
      </Group>
      <Group title={t("Add and join")}>
        <div className={s.pair}>
          <TextBox label={t("Prefix")} value={options.prefix} onChange={(prefix) => onChange({ prefix })} placeholder={t("Nothing")} even />
          <TextBox label={t("Suffix")} value={options.suffix} onChange={(suffix) => onChange({ suffix })} placeholder={t("Nothing")} even />
        </div>
        <Check label={t("Number the lines")} checked={options.number} onChange={(number) => onChange({ number })}>
          <div className={s.pair}>
            <NumberBox label={t("Start at")} value={options.numberStart} min={-1_000_000} max={1_000_000_000} onChange={(numberStart) => onChange({ numberStart })} />
            <TextBox label={t("Then")} value={options.numberSeparator} onChange={(numberSeparator) => onChange({ numberSeparator })} placeholder=". " even />
          </div>
          <Check label={t("Pad with zeros (01, 02…)")} checked={options.numberPad} onChange={(numberPad) => onChange({ numberPad })} />
        </Check>
        <Check label={t("Join into one line")} checked={options.join} onChange={(join) => onChange({ join })}>
          <TextBox label={t("Join with")} value={options.joinDelimiter} onChange={(joinDelimiter) => onChange({ joinDelimiter })} placeholder=", " even />
        </Check>
      </Group>
      <p className={s.about}>{t("This runs from top to bottom. In the text boxes, \\n means a line break and \\t a tab.")}</p>
      <Button kind="quiet" onClick={() => onChange(defaultLineOptions)}>
        {t("Switch everything off")}
      </Button>
    </div>
  );
}
