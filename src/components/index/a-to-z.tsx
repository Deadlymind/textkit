"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDesk } from "@/components/desk/desk";
import { t } from "@/i18n";
import { find } from "@/kit";
import { entries, type Entry } from "@/lib/entries";
import { useLocale } from "@/use-locale";
import s from "./a-to-z.module.css";

interface Letter {
  letter: string;
  entries: Entry[];
}

/** Under which letter a word belongs: without its accent, and digits all together. */
function letterOf(words: string, language: string): string {
  const first = words.normalize("NFD").match(/[\p{L}\p{N}]/u)?.[0] ?? "";
  return /\p{N}/u.test(first) ? "0–9" : first.toLocaleUpperCase(language);
}

/** Everything the app can do in the order of the alphabet, whatever alphabet that is. */
function inOrder(language: string): Letter[] {
  const { compare } = new Intl.Collator(language, { numeric: true });
  const sorted = [...entries].sort((a, b) => compare(t(a.words), t(b.words)) || Number(b.main) - Number(a.main));
  // The order of Chinese and Japanese follows the sound, which the first character does not show.
  if (language === "zh" || language === "ja") return [{ letter: "", entries: sorted }];
  const letters: Letter[] = [];
  for (const entry of sorted) {
    const letter = letterOf(t(entry.words), language);
    const last = letters.at(-1);
    if (last && compare(last.letter, letter) === 0) last.entries.push(entry);
    else letters.push({ letter, entries: [entry] });
  }
  return letters;
}

/** They are called what they look like, in every language. */
const spelledOut = new Set(["camelCase", "PascalCase", "snake_case", "kebab-case", "CONSTANT_CASE"]);

function Line({ entry, onOpen }: { entry: Entry; onOpen: () => void }) {
  return (
    <li data-main={entry.main || undefined}>
      <Link href={entry.href} onClick={onOpen}>
        <span translate={spelledOut.has(entry.words) ? "no" : undefined}>{t(entry.words)}</span> <small>{entry.main ? t(entry.tool.summary) : t(entry.tool.name)}</small>
      </Link>
    </li>
  );
}

export function AToZ() {
  const language = useLocale();
  const router = useRouter();
  const { edit } = useDesk();
  const [query, setQuery] = useState("");
  const letters = useMemo(() => inOrder(language), [language]);
  const asked = query.trim();
  const found = asked ? find(entries, asked, ({ words, tool, main }) => [t(words), words, t(tool.name), ...(main ? [...tool.keywords, t(tool.summary)] : [])]) : [];
  const leave = () => edit(null);
  return (
    <>
      <form
        className={s.search}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (!found.length) return;
          leave();
          router.push(found[0].href);
        }}
      >
        <Search size={26} strokeWidth={2} aria-hidden="true" />
        <label htmlFor="what" className="sr">
          {t("Search the tools")}
        </label>
        <input id="what" type="search" data-search-field="" value={query} placeholder={t("What do you want to do?")} autoComplete="off" spellCheck={false} enterKeyHint="go" onChange={(event) => setQuery(event.target.value)} />
      </form>
      {asked ? (
        <div className={s.found}>
          <p role="status">{found.length ? t("Enter opens the first one.") : t("Nothing matches “{query}”. Try the name of what you want to do, such as “sort” or “quotes”.", { query: asked })}</p>
          <ul>
            {found.map((entry) => (
              <Line key={`${entry.tool.slug}-${entry.words}`} entry={entry} onOpen={leave} />
            ))}
          </ul>
        </div>
      ) : (
        <div className={s.letters}>
          {letters.map(({ letter, entries: list }) => (
            <section key={letter} aria-label={letter || t("All tools")}>
              {letter ? <h2 translate="no">{letter}</h2> : null}
              <ul>
                {list.map((entry) => (
                  <Line key={`${entry.tool.slug}-${entry.words}`} entry={entry} onOpen={leave} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
