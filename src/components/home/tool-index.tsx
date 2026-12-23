"use client";

import { Search, Star } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { useBase, useDesk } from "@/components/desk/desk";
import { useChain } from "@/components/desk/use-chain";
import { useJob } from "@/components/desk/use-job";
import { plural, t } from "@/i18n";
import { find } from "@/kit";
import { nameOf } from "@/lib/describe";
import { duration, number } from "@/lib/presentation";
import { toggleFavourite, useShelf } from "@/lib/shelf";
import type { Job } from "@/lib/text/engine";
import { searchFor, type Glance } from "@/lib/text/glance";
import { getTool, toolHref, tools, type ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./tool-index.module.css";

/** What each tool has to say about the text on the sheet, in one line. */
function answerOf(slug: ToolSlug, facts: Glance): string {
  switch (slug) {
    case "text-cleaner":
      return facts.troubles ? plural(facts.troubles, "{count} thing to fix", "{count} things to fix") : t("Nothing to fix");
    case "word-counter":
      return t("{words}, {time} to read", { words: plural(facts.words, "{count} word", "{count} words"), time: duration(facts.readingSeconds) });
    case "case-converter":
      return facts.title || t("No letters yet");
    case "line-tools": {
      const lines = plural(facts.lines, "{count} line", "{count} lines");
      return facts.repeatedLines ? t("{lines}, {n} of them repeated", { lines, n: number(facts.repeatedLines) }) : t("{lines}, all different", { lines });
    }
    case "find-replace":
      return facts.top ? plural(facts.top.count, "“{word}” comes up {count} time", "“{word}” comes up {count} times", { word: facts.top.term }) : t("No word comes up twice");
    case "text-diff":
      return facts.linesToChange ? plural(facts.linesToChange, "{count} line differs from the tidy version", "{count} lines differ from the tidy version") : t("Same as the tidy version");
    case "text-extractor":
      if (!facts.found) return t("No addresses, links or numbers");
      return facts.found.total > 1 ? t("{first} and {n} more", { first: facts.found.first, n: number(facts.found.total - 1) }) : facts.found.first;
    case "hidden-characters":
      if (!facts.hidden) return t("Nothing is hidden");
      return facts.hidden.total > 1 ? t("{first} and {n} more", { first: nameOf(facts.hidden.name), n: number(facts.hidden.total - 1) }) : nameOf(facts.hidden.name);
    case "readability":
      return plural(facts.longestSentence, "The longest sentence has {count} word", "The longest sentence has {count} words");
    case "text-transform":
      return facts.reversed || t("No letters yet");
    case "text-generator":
      return facts.slug || t("No letters yet");
  }
}

/** Every tool with a live answer about the text on the sheet, like the index at the back of a book. */
export function ToolIndex() {
  const language = useLocale();
  const desk = useDesk();
  const shelf = useShelf();
  const [query, setQuery] = useState("");
  const base = useBase(null, language);
  const { text } = useChain("index", base, desk.state.steps, language);
  const settled = useDeferredValue(text);
  const job = useMemo<Extract<Job, { tool: "glance" }>>(() => ({ tool: "glance", text: settled, language }), [settled, language]);
  const { result: facts } = useJob("index-glance", job);

  const found = find(tools, query, (tool) => [t(tool.name), tool.name, t(tool.heading), ...tool.features.map((feature) => t(feature)), ...tool.features, ...tool.keywords]);
  const list = query.trim() ? found : [...found].sort((a, b) => Number(shelf.favourites.includes(b.slug)) - Number(shelf.favourites.includes(a.slug)));
  const recent = shelf.recent.slice(0, 3);
  const take = () => {
    if (desk.state.text === null) desk.takeMinutes();
    desk.edit(null);
  };
  /** A tool opens with what its line here says, not with another of its jobs. */
  const open = (slug: ToolSlug) => {
    take();
    if (!facts) return;
    if (slug === "find-replace" && facts.top) desk.setOptions("replace", searchFor(facts.top.term));
    if (slug === "text-extractor" && facts.found) desk.setOptions("extract", { kind: facts.found.kind });
    if (slug === "text-generator" && facts.slug) desk.setOptions("generator", { make: "slug" });
    // The minutes come with their tidy version. Any other text has to bring it along.
    if (slug === "text-diff" && facts.tidied !== null && desk.state.other === null && (desk.state.text !== null || desk.state.steps.length)) desk.setOther(facts.tidied);
  };

  return (
    <section className={`${s.index} wrap`} aria-labelledby="index-title">
      <header className={s.head}>
        <h2 id="index-title">{t("Every tool, tried on this text")}</h2>
        <label className={s.search}>
          <Search size={19} aria-hidden="true" />
          <span className="sr">{t("Search the tools")}</span>
          <input type="search" data-search-field="" value={query} placeholder={t("Search the tools")} autoComplete="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </header>
      {recent.length && !query ? (
        <p className={s.recent}>
          {t("Used last:")}{" "}
          {recent.map((slug) => (
            <Link key={slug} href={toolHref(slug)} onClick={take}>
              {t(getTool(slug).name)}
            </Link>
          ))}
        </p>
      ) : null}
      <ul className={s.list} data-desk-part="">
        {list.map((tool) => {
          const starred = shelf.favourites.includes(tool.slug);
          return (
            <li key={tool.slug}>
              <Link href={toolHref(tool.slug)} onClick={() => open(tool.slug)}>
                <span className={s.name}>
                  <span>{t(tool.name)}</span>
                </span>
                <span className={s.dots} aria-hidden="true" />
                <span className={s.answer} data-user-content="" dir="auto" data-even={tool.slug === "text-generator" || undefined}>
                  {facts ? answerOf(tool.slug, facts) : "…"}
                </span>
              </Link>
              <button type="button" aria-pressed={starred} aria-label={t("Favourite: {tool}", { tool: t(tool.name) })} title={starred ? t("Take it off the top") : t("Keep it at the top")} onClick={() => toggleFavourite(tool.slug)}>
                <Star size={20} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
              </button>
            </li>
          );
        })}
      </ul>
      {list.length ? null : (
        <p className={s.none} role="status">
          {t("No tool matches “{query}”. Try the name of what you want to do, such as “sort” or “quotes”.", { query: query.trim() })}
        </p>
      )}
    </section>
  );
}
