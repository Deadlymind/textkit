"use client";

import { t } from "@/i18n";
import s from "./view-switch.module.css";

/** plain: the result as it is. changes: old and new in one. list: whatever the tool lists. */
export type View = "plain" | "changes" | "list";
const names: Record<View, string> = { plain: "Plain", changes: "Changes", list: "List" };

/** Which way to look at a result. */
export function ViewSwitch({ views, view, listName, onView }: { views: readonly View[]; view: View; listName?: string; onView: (view: View) => void }) {
  return (
    <div className={s.views} role="group" aria-label={t("View")}>
      {views.map((one) => (
        <button key={one} type="button" aria-pressed={view === one} onClick={() => onView(one)}>
          {one === "list" && listName ? listName : t(names[one])}
        </button>
      ))}
    </div>
  );
}
