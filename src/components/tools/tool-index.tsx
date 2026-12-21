"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { number } from "@/components/tool/presentation";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { ToolIcon } from "@/components/tool/tool-icon";
import { toolHref, tools, type ToolInfo } from "@/lib/tools";
import { cn } from "@/lib/utils";

const normalise = (value: string, lang: string) =>
  value
    .toLocaleLowerCase(lang)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .trim();

interface Hit {
  tool: ToolInfo;
  score: number;
  /** Features that match the search, shown first. */
  matched: Set<string>;
}

const searchHints: Record<string, string[]> = {
  "line-tools": ["Sort"],
  "find-replace": ["Find"],
  "text-cleaner": ["Strip emoji"],
};

function search(query: string, lang: string): Hit[] {
  const terms = normalise(query, lang).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return tools.map((tool) => ({ tool, score: 0, matched: new Set<string>() }));
  const hits: Hit[] = [];
  for (const tool of tools) {
    const name = normalise(`${tool.name} ${tool.heading} ${t(tool.name)} ${t(tool.heading)}`, lang);
    const features = tool.features.map((f) => [f, normalise(`${f} ${t(f)}`, lang)] as const);
    const hints = (searchHints[tool.slug] ?? []).map((hint) => t(hint)).join(" ");
    const rest = normalise(`${tool.summary} ${tool.title} ${tool.keywords.join(" ")} ${t(tool.summary)} ${t(tool.title)} ${t(tool.intro)} ${hints}`, lang);
    const matched = new Set<string>();
    let score = 0;
    let all = true;
    for (const term of terms) {
      let found = false;
      if (name.includes(term)) {
        score += 5;
        found = true;
      }
      for (const [feature, text] of features) {
        if (text.includes(term)) {
          matched.add(feature);
          score += 3;
          found = true;
        }
      }
      if (rest.includes(term)) {
        score += 1;
        found = true;
      }
      if (!found) all = false;
    }
    if (all) hits.push({ tool, score, matched });
  }
  return hits.sort((a, b) => b.score - a.score);
}

/** Searchable grid of every tool. Typing "/" anywhere on the page jumps to the search box. */
export function ToolIndex({ autoFocus = false }: { autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const lang = useLocale();
  const hits = useMemo(() => search(query, lang), [query, lang]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div>
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              setQuery("");
            }
          }}
          placeholder="Search the tools: “duplicate lines”, “snake case”, “slug”…"
          aria-label="Search the tools"
          aria-controls="tool-results"
          className="h-12 w-full rounded-xl border bg-card pr-20 pl-10 text-[15px] shadow-xs outline-none transition-colors placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 [&::-webkit-search-cancel-button]:hidden"
        />
        <div className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-2">
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear the search"
              className="rounded-md p-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </button>
          ) : (
            <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:block" aria-hidden="true">
              /
            </kbd>
          )}
        </div>
      </div>
      <p translate="no" className="mt-3 text-sm text-muted-foreground break-words" role="status">
        {query.trim() === ""
          ? t(`${tools.length} tools, ${tools.reduce((n, t) => n + t.features.length, 0)} things they can do.`)
          : hits.length === 0
            ? t("Nothing matches that search.")
            : t(hits.length === 1 ? "{n} tool matches “{query}”." : "{n} tools match “{query}”.", { n: number(hits.length), query: query.trim() })}
      </p>

      {hits.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium break-words">No tool for “<bdi translate="no">{query.trim()}</bdi>” yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Try a simpler word such as “sort”, “count”, “replace” or “emoji”.</p>
          <button type="button" onClick={() => setQuery("")} className="mt-4 text-sm font-medium text-brand underline-offset-4 hover:underline">
            Show all tools
          </button>
        </div>
      ) : (
        <ul id="tool-results" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hits.map(({ tool, matched }) => {
            const features = [...tool.features].sort((a, b) => Number(matched.has(b)) - Number(matched.has(a)));
            return (
              <li key={tool.slug}>
                <Link
                  href={toolHref(tool.slug)}
                  className="group flex h-full flex-col rounded-xl border bg-card p-5 shadow-xs outline-none transition-colors hover:border-brand/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand">
                      <ToolIcon slug={tool.slug} className="size-5" />
                    </span>
                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" />
                  </div>
                  <h2 className="mt-4 text-2xl leading-tight tracking-tight">{tool.heading}</h2>
                  <p className="mt-1.5 text-sm text-muted-foreground">{tool.summary}</p>
                  <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Features">
                    {features.slice(0, 7).map((feature) => (
                      <li
                        key={feature}
                        className={cn(
                          "max-w-full [overflow-wrap:anywhere] rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground",
                          matched.has(feature) && "border-brand/50 bg-brand-soft text-foreground",
                        )}
                      >
                        {feature}
                      </li>
                    ))}
                    {features.length > 7 ? <li className="px-1 py-0.5 font-mono text-[11px] text-muted-foreground">+{number(features.length - 7)} more</li> : null}
                  </ul>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
