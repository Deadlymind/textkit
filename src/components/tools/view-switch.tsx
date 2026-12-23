"use client";

import { t } from "@/i18n";
import s from "./view-switch.module.css";

/** Which way to look at something: beside its heading, and never a change to it. */
export function Views<V extends string>({ views, view, onView }: { views: readonly { value: V; label: string }[]; view: V; onView: (view: V) => void }) {
  return (
    <div className={s.views} role="group" aria-label={t("View")}>
      {views.map(({ value, label }) => (
        <button key={value} type="button" aria-pressed={view === value} onClick={() => onView(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** plain: the result as it is. changes: old and new in one. list: whatever the tool lists. */
export type View = "plain" | "changes" | "list";
const names: Record<View, string> = { plain: "Plain", changes: "Changes", list: "List" };

/** Which way to look at a result. */
export function ViewSwitch({ views, view, listName, onView }: { views: readonly View[]; view: View; listName?: string; onView: (view: View) => void }) {
  return <Views views={views.map((value) => ({ value, label: value === "list" && listName ? listName : t(names[value]) }))} view={view} onView={onView} />;
}
