"use client";

import { useMemo } from "react";
import { useJob } from "@/components/desk/use-job";
import { t } from "@/i18n";
import { number } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import s from "./changes.module.css";

/** Beyond this the words of two texts are not compared one by one. */
export const comparable = 60_000;

/** Both texts in one: what went is struck out, what came is highlighted. */
export function Changes({ before, after }: { before: string; after: string }) {
  const job = useMemo<Extract<Job, { tool: "diff" }>>(() => ({ tool: "diff", a: before, b: after, options: { mode: "word", ignoreCase: false, ignoreWhitespace: false, collapse: true } }), [before, after]);
  const { result, pending } = useJob("changes", job);
  if (result?.identical) return <p className={s.note}>{t("Nothing changes: the text comes out as it went in.")}</p>;
  return (
    // The keyboard has to reach a box that scrolls.
    <div className={s.changes} tabIndex={0} role="region" aria-label={t("Changes")} aria-busy={pending || undefined} translate="no" dir="auto">
      {result?.parts?.map((part, index) => {
        if (part.hiddenCharacters) {
          return (
            <span key={index} className={s.skip}>
              {t("{n} characters unchanged", { n: number(part.hiddenCharacters) })}
            </span>
          );
        }
        if (part.t === -1) return <del key={index}>{visible(part.a ?? "")}</del>;
        if (part.t === 1) return <ins key={index}>{visible(part.b ?? "")}</ins>;
        return part.b ?? part.a;
      })}
    </div>
  );
}

/** A line break that comes or goes has to show itself. */
const visible = (text: string) => text.replace(/\n/g, "\u21b5\n");
