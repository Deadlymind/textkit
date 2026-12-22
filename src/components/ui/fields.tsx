"use client";

import { useId, useState, type ReactNode } from "react";
import { locale, t } from "@/i18n";
import s from "./ui.module.css";

/** A group of options under a small heading. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className={s.group}>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

/**
 * A switch with an optional explanation. `count` says how often it did something in the text at hand.
 * `children` are the choices that only matter while it is on.
 */
export function Check({ label, hint, count, checked, onChange, disabled, children }: { label: string; hint?: string; count?: number; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean; children?: ReactNode }) {
  const id = useId();
  return (
    <div className={s.check} data-off={disabled || undefined}>
      <label>
        <input type="checkbox" checked={checked} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(event) => onChange(event.target.checked)} />
        <span>{label}</span>
        {count && checked && !disabled ? (
          <span className={s.did} title={t("Places changed: {n}", { n: count })}>
            <span className="marker">{count.toLocaleString(locale())}</span>
          </span>
        ) : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className={s.hint}>
          {hint}
        </p>
      ) : null}
      {checked && !disabled && children ? <div className={s.nested}>{children}</div> : null}
    </div>
  );
}

export interface Option<V extends string> {
  value: V;
  label: string;
  hint?: string;
}

/** One of a few, all visible: in a row, or in `columns`. Three columns are for five choices, three and two. */
export function Choice<V extends string>({ label, value, options, onChange, hideLabel, columns }: { label: string; value: V; options: readonly Option<V>[]; onChange: (value: V) => void; hideLabel?: boolean; columns?: 1 | 2 | 3 }) {
  const id = useId();
  const hint = options.find((option) => option.value === value)?.hint;
  return (
    <fieldset className={s.choice} data-columns={columns}>
      <legend className={hideLabel ? "sr" : s.name}>{label}</legend>
      <div className={s.segments}>
        {options.map((option) => (
          <label key={option.value} className={s.segment}>
            <input type="radio" name={id} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {hint ? <p className={s.hint}>{hint}</p> : null}
    </fieldset>
  );
}

/** One of many, in a list that opens. */
export function Pick<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: readonly Option<V>[]; onChange: (value: V) => void }) {
  return (
    <label className={s.field}>
      <span className={s.name}>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as V)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A number that may be half typed. Only numbers within the range count; leaving the field puts it right. */
export function NumberBox({ label, value, min, max, onChange, unit }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void; unit?: string }) {
  const [typed, setTyped] = useState<string | null>(null);
  const id = useId();
  const number = typed === null || typed.trim() === "" ? Number.NaN : Number(typed);
  const wrong = typed !== null && !(number >= min && number <= max);
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.name}>
        {label}
      </label>
      <span className={s.number}>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={typed ?? value}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? `${id}-range` : undefined}
          onChange={(event) => {
            const text = event.target.value;
            setTyped(text);
            const next = Math.round(Number(text));
            if (text.trim() !== "" && next >= min && next <= max) onChange(next);
          }}
          onBlur={() => {
            if (wrong && Number.isFinite(number)) onChange(Math.min(max, Math.max(min, Math.round(number))));
            setTyped(null);
          }}
        />
        {unit ? <span>{unit}</span> : null}
      </span>
      {wrong ? (
        <p id={`${id}-range`} className={s.wrong}>
          {`${min.toLocaleString(locale())} – ${max.toLocaleString(locale())}`}
        </p>
      ) : null}
    </div>
  );
}

/** A short text of the visitor's own, such as a separator. */
export function TextBox({ label, value, onChange, placeholder, error, even }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; error?: string; even?: boolean }) {
  const id = useId();
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.name}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        dir="auto"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        data-even={even || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p id={`${id}-error`} className={s.wrong}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
