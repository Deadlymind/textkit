"use client";

import { Button } from "@/components/ui/button";
import { Check, Choice, Group } from "@/components/ui/fields";
import { t } from "@/i18n";
import { defaultCleanOptions, type CleanOptions } from "@/lib/text/clean";
import s from "./options.module.css";
import type { PanelProps } from "./types";

const off: CleanOptions = {
  stripHtml: false,
  removeInvisible: false,
  quotes: "keep",
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
  doubledWords: false,
  punctuationSpaces: false,
  collapseSpaces: false,
  trimLines: false,
  trimIndents: false,
  collapseBlankLines: false,
};
/** What is a mistake in nearly every text. Curly quotes, long dashes and accents are none. */
const thorough: CleanOptions = {
  ...off,
  stripHtml: true,
  removeInvisible: true,
  lineBreaks: "unwrap",
  doubledWords: true,
  punctuationSpaces: true,
  collapseSpaces: true,
  trimLines: true,
  collapseBlankLines: true,
};

export function CleanPanel({ options, onChange, result }: PanelProps<"clean">) {
  const did = (id: keyof CleanOptions) => result?.steps.find((step) => step.id === id)?.count;
  return (
    <div className={s.panel}>
      <div className={s.row}>
        <Button onClick={() => onChange(defaultCleanOptions)}>{t("Careful")}</Button>
        <Button onClick={() => onChange(thorough)}>{t("Thorough")}</Button>
        <Button kind="quiet" onClick={() => onChange(off)}>
          {t("All off")}
        </Button>
      </div>
      <Group title={t("Spaces")}>
        <Check label={t("Make double spaces single")} hint={t("Tabs and columns stay.")} count={did("collapseSpaces")} checked={options.collapseSpaces} onChange={(collapseSpaces) => onChange({ collapseSpaces })} />
        <Check label={t("Trim the ends of lines")} count={did("trimLines")} checked={options.trimLines} onChange={(trimLines) => onChange({ trimLines })} />
        <Check label={t("Trim the starts of lines")} hint={t("Lists inside lists lose their indents.")} count={did("trimIndents")} checked={options.trimIndents} onChange={(trimIndents) => onChange({ trimIndents })} />
        <Check label={t("Close gaps before full stops and commas")} count={did("punctuationSpaces")} checked={options.punctuationSpaces} onChange={(punctuationSpaces) => onChange({ punctuationSpaces })} />
      </Group>
      <Group title={t("Line breaks")}>
        <Choice
          label={t("Line breaks")}
          hideLabel
          columns={1}
          value={options.lineBreaks}
          onChange={(lineBreaks) => onChange({ lineBreaks })}
          options={[
            { value: "keep", label: t("Keep"), hint: t("Line breaks are left where they are.") },
            { value: "unwrap", label: t("Fix hard wraps"), hint: t("Lines that were cut at the page width are joined. Lists, addresses and poems keep theirs.") },
            { value: "remove", label: t("Remove all"), hint: t("Every line break becomes a single space.") },
          ]}
        />
        <Check label={t("Allow one blank line at most")} count={did("collapseBlankLines")} checked={options.collapseBlankLines} disabled={options.lineBreaks === "remove"} onChange={(collapseBlankLines) => onChange({ collapseBlankLines })} />
      </Group>
      <Group title={t("Punctuation and letters")}>
        <Choice
          label={t("Quotation marks")}
          value={options.quotes}
          onChange={(quotes) => onChange({ quotes })}
          options={[
            { value: "keep", label: t("Keep") },
            { value: "straight", label: t("Straight"), hint: t("“ ” ‘ ’ become \" and '.") },
            { value: "curly", label: t("Curly"), hint: t("In the style of the language that the text is written in.") },
          ]}
        />
        <Check label={t("Normalise dashes and ellipses")} hint={t("– and — become -, … becomes three dots.")} count={did("normalizeDashes")} checked={options.normalizeDashes} onChange={(normalizeDashes) => onChange({ normalizeDashes })} />
        <Check label={t("Remove words typed twice")} hint={t("“the the” becomes “the”.")} count={did("doubledWords")} checked={options.doubledWords} onChange={(doubledWords) => onChange({ doubledWords })} />
        <Check label={t("Remove accents")} hint={t("é → e, ñ → n, ß → ss.")} count={did("removeAccents")} checked={options.removeAccents} onChange={(removeAccents) => onChange({ removeAccents })} />
      </Group>
      <Group title={t("Markup and hidden characters")}>
        <Check
          label={t("Remove zero-width and non-printing characters")}
          hint={t("Non-breaking spaces become normal ones, except where they belong, as in 10 kg.")}
          count={did("removeInvisible")}
          checked={options.removeInvisible}
          onChange={(removeInvisible) => onChange({ removeInvisible })}
        />
        <Check label={t("Strip HTML tags")} hint={t("Keeps the text and decodes &amp; style entities.")} count={did("stripHtml")} checked={options.stripHtml} onChange={(stripHtml) => onChange({ stripHtml })} />
        <Check label={t("Strip emoji")} count={did("stripEmoji")} checked={options.stripEmoji} onChange={(stripEmoji) => onChange({ stripEmoji })} />
      </Group>
      <p className={s.about}>{t("Code between backticks keeps its spaces, quotes, tags and line breaks.")}</p>
    </div>
  );
}
