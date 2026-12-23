"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { find } from "@/kit";
import { entries, type Entry } from "@/lib/entries";
import { useLocale } from "@/use-locale";
import s from "./pages.module.css";

const never = () => () => undefined;

/** Tools whose name or features share a word with the address that does not exist. */
function guesses(path: string): Entry[] {
  const hits = new Map<string, { entry: Entry; count: number }>();
  const words = path
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !["tools", "tool", "text", "html", "index"].includes(word));
  for (const word of words) {
    for (const entry of find(entries, word, ({ words: name, tool }) => [name, ...tool.keywords])) {
      const hit = hits.get(entry.tool.slug);
      hits.set(entry.tool.slug, { entry: hit?.entry ?? entry, count: (hit?.count ?? 0) + 1 });
    }
  }
  return [...hits.values()].sort((a, b) => b.count - a.count).slice(0, 3).map((hit) => hit.entry);
}

/** A broken address shows the way it came. */
function readable(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/** The address that was asked for, struck out the way a proof-reader does it, and what may have been meant. */
export function Lost() {
  useLocale();
  const path = useSyncExternalStore(
    never,
    () => readable(window.location.pathname),
    () => "",
  );
  const meant = guesses(path);
  return (
    <div className={s.lost}>
      <p className={s.address} translate="no" dir="ltr">
        <del>{path || "/"}</del>
      </p>
      <h1>{t("This page could not be found")}</h1>
      <p>{t("The link may be broken, or the page may have moved.")}</p>
      {meant.length ? (
        <>
          <h2>{t("Perhaps you were looking for")}</h2>
          <ul>
            {meant.map(({ tool }) => (
              <li key={tool.slug}>
                <Link href={`/tools/${tool.slug}/`}>
                  <span className="marker">{t(tool.heading)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className={s.ways}>
        <Link href="/">{t("Home")}</Link> <Link href="/tools/">{t("Browse the tools")}</Link>
      </p>
    </div>
  );
}
