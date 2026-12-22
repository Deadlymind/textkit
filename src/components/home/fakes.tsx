"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { t } from "@/i18n";
import { nameOf } from "@/lib/describe";
import { codePoint, findHidden, hiddenName } from "@/lib/text/hidden";
import { useLocale } from "@/use-locale";
import s from "./fakes.module.css";

/** Only one of them is written with plain letters. In a browser's address bar all three look the same. */
const addresses = ["p\u0456eclub.example", "pieclub.example", "pie\u200bclub.example"];
const letters = addresses.map((address) => Array.from(address));
const flaws = addresses.map((address) => findHidden(address));
const real = flaws.findIndex((found) => found.length === 0);

/** A guessing game with the real finder: which address would you trust? */
export function Fakes() {
  useLocale();
  const [glass, setGlass] = useState({ row: 0, at: 0 });
  const [picked, setPicked] = useState<number | null>(null);
  const char = letters[glass.row][glass.at];
  const code = char.codePointAt(0) ?? 0;
  const flaw = flaws[glass.row].find((hit) => hit.at === glass.at);

  const pick = (row: number) => {
    setPicked(row);
    const wrong = row === real ? flaws.findIndex((found) => found.length > 0) : row;
    setGlass({ row: wrong, at: flaws[wrong][0].at });
  };
  const follow = (event: PointerEvent<HTMLButtonElement>, row: number) => {
    // The events of a finger all belong to the letter it touched first: ask what is under it now.
    const under = event.pointerType === "mouse" ? event.target : document.elementFromPoint(event.clientX, event.clientY);
    const at = under instanceof HTMLElement && event.currentTarget.contains(under) ? Number(under.dataset.at ?? Number.NaN) : Number.NaN;
    if (Number.isInteger(at) && (at !== glass.at || row !== glass.row)) setGlass({ row, at });
  };
  const step = (event: KeyboardEvent, row: number) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const count = letters[row].length;
    const from = glass.row === row ? glass.at : by > 0 ? -1 : 0;
    setGlass({ row, at: (from + by + count) % count });
  };

  return (
    <section className={s.band} aria-labelledby="fakes-title">
      <div className={`${s.inside} wrap`}>
        <div className={s.text}>
          <h2 id="fakes-title">{picked === null ? t("One of these addresses is real.") : picked === real ? t("Right. The other two lead somewhere else.") : t("That one leads somewhere else.")}</h2>
          <p>{picked === null ? t("Move over the letters to look at them through the glass, then pick the one you would trust with your password.") : t("To a computer these are three different addresses. TextKit marks every letter that only looks right, and every character that does not look like anything.")}</p>
          <div className={s.choices}>
            {letters.map((row, index) => (
              <button
                key={addresses[index]}
                type="button"
                translate="no"
                dir="ltr"
                className={s.address}
                data-state={picked === null ? undefined : index === real ? "real" : "fake"}
                aria-pressed={picked === index}
                // The name begins with what can be seen, for those who say it aloud.
                aria-label={`${addresses[index]}, ${
                  picked === null
                    ? t("address {n}", { n: index + 1 })
                    : index === real
                      ? t("address {n}: real", { n: index + 1 })
                      : t("address {n}: false, it holds {name}", { n: index + 1, name: nameOf(hiddenName(flaws[index][0].code)) })
                }`}
                onClick={() => pick(index)}
                onPointerMove={(event) => follow(event, index)}
                onKeyDown={(event) => step(event, index)}
              >
                {row.map((letter, at) => (
                  <span key={at} data-at={at} data-flaw={(picked !== null && flaws[index].some((hit) => hit.at === at)) || undefined} data-seen={(glass.row === index && glass.at === at) || undefined}>
                    {letter}
                  </span>
                ))}
              </button>
            ))}
          </div>
          <div className={s.after}>
            {picked === null ? null : <Button onClick={() => setPicked(null)}>{t("Look again")}</Button>}
            <ButtonLink href="/tools/hidden-characters/" kind={picked === null ? "plain" : "main"}>
              {t("Look for hidden characters in a text")}
            </ButtonLink>
          </div>
        </div>
        <figure className={s.figure}>
          <div className={s.glass} data-flaw={(picked !== null && flaw !== undefined) || undefined}>
            <span translate="no" dir="ltr" data-empty={char === "\u200b" || undefined}>
              {char}
            </span>
          </div>
          <figcaption aria-live="polite">
            <strong translate="no">{codePoint(code)}</strong>
            <span>{nameOf(hiddenName(code))}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
