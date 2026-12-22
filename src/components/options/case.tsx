"use client";

import { useId } from "react";
import { t } from "@/i18n";
import { caseList } from "@/lib/text/case";
import s from "./options.module.css";
import type { PanelProps } from "./types";

/** The styles, each written the way it writes. */
export function CasePanel({ options, onChange }: PanelProps<"case">) {
  const id = useId();
  return (
    <fieldset className={s.cases}>
      <legend className="sr">{t("Case style")}</legend>
      {caseList.map((style) => (
        <label key={style.id} title={t(style.hint)}>
          <input type="radio" name={id} value={style.id} checked={options.to === style.id} aria-label={`${t(style.label)}, ${t(style.hint)}`} onChange={() => onChange({ to: style.id })} />
          <strong translate="no">{t(style.label)}</strong>
          <small>{t(style.hint)}</small>
        </label>
      ))}
    </fieldset>
  );
}
