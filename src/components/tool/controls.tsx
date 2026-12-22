"use client";

import { useId, useState, type ReactNode } from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** A row of mutually exclusive choices. Arrow keys move between them. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: ReactNode; title?: string }[];
  /** Accessible name for the group. */
  label: string;
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as T);
      }}
      aria-label={label}
      className={cn("inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg border bg-muted/60 p-0.5", className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          title={option.title}
          className="inline-flex min-h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-normal text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm dark:data-[state=on]:bg-input/60 [&_svg]:size-3.5"
        >
          {option.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}

export function Check({
  checked,
  onChange,
  label,
  hint,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-2", disabled && "opacity-50", className)}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(state) => onChange(state === true)} className="mt-0.5" />
      <div className="min-w-0 leading-tight">
        <Label htmlFor={id} className="text-sm leading-5 font-normal">
          {label}
        </Label>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

/** A labelled control. Pass a function to receive the id for the control. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children(id)}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  mono = true,
  className,
  invalid,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: ReactNode;
  mono?: boolean;
  className?: string;
  invalid?: boolean;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => (
        <Input
          id={id}
          value={value}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          onChange={(event) => onChange(event.target.value)}
          className={cn(mono && "font-mono text-[13px] md:text-[13px]")}
        />
      )}
    </Field>
  );
}

/** A number box that only reports valid numbers, so half-typed values never reach the tool. */
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  hint,
  className,
}: {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  hint?: ReactNode;
  className?: string;
}) {
  // What is being typed, remembered together with the value it stands for. When the value is
  // changed from outside (a preset, a reset), the stale draft is ignored.
  const [draft, setDraft] = useState<{ text: string; value: number } | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => (
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft && draft.value === value ? draft.text : String(value)}
          onChange={(event) => {
            const text = event.target.value;
            const parsed = Number(text);
            const valid = text.trim() !== "" && Number.isFinite(parsed);
            const next = valid ? clamp(parsed) : value;
            setDraft({ text, value: next });
            if (valid && next !== value) onChange(next);
          }}
          onBlur={() => setDraft(null)}
          className="tabular font-mono text-[13px] md:text-[13px]"
        />
      )}
    </Field>
  );
}

/** The card that holds a tool's settings. */
export function Options({ children, className }: { children: ReactNode; className?: string }) {
  return <section aria-label="Options" className={cn("rounded-xl border bg-card p-3 shadow-xs sm:p-4", className)}>{children}</section>;
}

export function OptionGroup({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("min-w-0 space-y-2.5", className)}>
      <legend className="mb-2.5 font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}
