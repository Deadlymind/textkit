"use client";

import { locale, t } from "@/i18n";
import { number, statistic } from "@/components/tool/presentation";
import { useId, useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { proseSample } from "@/components/tool/samples";
import { useWorkingText } from "@/components/tool/text-store";
import { ToolIcon } from "@/components/tool/tool-icon";
import { countWords } from "@/lib/text/count";
import { countGraphemes } from "@/lib/text/segment";
import { toolHref, tools } from "@/lib/tools";

/**
 * The hero's writing pad. Whatever is typed here is the shared working text, so choosing a
 * tool underneath opens it with this text already in place.
 */
export function StartBox() {
  const id = useId();
  const [text, setText] = useWorkingText();
  const counts = useMemo(() => {
    // Keep the landing page instant: very long pastes are counted on the tool page instead.
    if (text.length > 300_000) return null;
    return { words: countWords(text), characters: countGraphemes(text) };
  }, [text]);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-lg shadow-brand/5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b bg-muted/40 px-4 py-2">
        <label htmlFor={id} className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          Start with your text
        </label>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">
          <span translate="no" className="tabular" aria-live="polite">
            {!counts ? t("Large text loaded") : locale() === "en"
              ? `${number(counts.words)} ${counts.words === 1 ? "word" : "words"} · ${number(counts.characters)} ${counts.characters === 1 ? "character" : "characters"}`
              : `${statistic("Words", counts.words)} · ${statistic("Characters", counts.characters)}`}
          </span>
          {text.length === 0 ? (
            <button type="button" onClick={() => setText(proseSample, true)} className="rounded font-sans font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              Try a sample
            </button>
          ) : (
            <button type="button" onClick={() => setText("")} className="rounded font-sans font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              Clear
            </button>
          )}
        </div>
      </div>
      <textarea
        dir="auto"
        id={id}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste or type anything here, then pick a tool below…"
        spellCheck={false}
        className="bg-ruled block h-44 w-full resize-y bg-transparent px-4 py-[7px] font-mono text-[14px] leading-8 outline-none placeholder:text-muted-foreground/70"
      />
      <div className="border-t bg-muted/30 p-3">
        <div className="mb-2 flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <ArrowRight className="size-3.5 text-brand rtl:rotate-180" /> Then open it in
        </div>
        <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool.slug}>
              <Link
                href={toolHref(tool.slug)}
                className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-[13px] font-medium outline-none transition-colors hover:border-brand/60 hover:bg-brand-soft/50 focus-visible:ring-2 focus-visible:ring-ring dark:bg-input/20"
              >
                <ToolIcon slug={tool.slug} className="size-4 shrink-0 text-brand" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{tool.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
