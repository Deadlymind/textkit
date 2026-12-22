"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useDesk } from "@/components/desk/desk";
import { t } from "@/i18n";
import { toggleFavourite, useShelf, visited } from "@/lib/shelf";
import { getTool, toolHref, tools, type ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./tool-page.module.css";

/** All tools in one row, the favourites first. The text on the desk goes along. */
export function ToolTabs({ slug }: { slug: ToolSlug }) {
  useLocale();
  const { edit } = useDesk();
  const { favourites } = useShelf();
  const row = useRef<HTMLUListElement>(null);
  const list = [...tools].sort((a, b) => Number(favourites.includes(b.slug)) - Number(favourites.includes(a.slug)));

  useEffect(() => visited(slug), [slug]);
  // On a phone the row is longer than the window: the tool that is open should be in it.
  useEffect(() => {
    const box = row.current;
    const here = box?.querySelector<HTMLElement>("[aria-current]");
    if (box && here) box.scrollLeft = here.offsetLeft - (box.clientWidth - here.offsetWidth) / 2;
  }, [slug, favourites]);

  return (
    <nav className={s.tabs} aria-label={t("Tools")}>
      <ul ref={row}>
        {list.map((tool) => (
          <li key={tool.slug}>
            <Link href={toolHref(tool.slug)} aria-current={tool.slug === slug ? "page" : undefined} onClick={() => edit(null)}>
              <span>{t(tool.name)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Marks a tool as a favourite, which moves it to the front of every list. */
export function FavouriteButton({ slug }: { slug: ToolSlug }) {
  useLocale();
  const { favourites } = useShelf();
  const starred = favourites.includes(slug);
  return (
    <button type="button" className={s.star} aria-pressed={starred} aria-label={t("Favourite: {tool}", { tool: t(getTool(slug).name) })} title={starred ? t("Take it off the top") : t("Keep it at the top")} onClick={() => toggleFavourite(slug)}>
      <Star size={26} strokeWidth={1.9} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
    </button>
  );
}
