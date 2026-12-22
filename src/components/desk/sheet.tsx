"use client";

import { useMemo, type CSSProperties, type ReactNode, type RefObject } from "react";
import { glide } from "@/lib/motion";
import type { FindingKind } from "@/lib/text/findings";
import { flatten, type Layer, type Piece } from "@/lib/text/marks";
import s from "./sheet.module.css";

/** What a mark on the sheet can mean. */
export type MarkKind = FindingKind | "match" | "place" | "long" | "chosen" | "styled" | "added" | "gone";
export type MarkLayer = Layer<MarkKind>;

/** Longer texts are shown plainly: two layers of them would make typing slow. */
export const markedLength = 60_000;

/** Of the hidden characters only spaces have a width that can be coloured in. The others are shown by a pin. */
const isBare = (words: string) => !/[\p{Zs}\u2800\u3164\uffa0\u115f\u1160]/u.test(words);
/** Marks on things that take no room: they get a bar of their own. */
const isBreak = (piece: Piece<MarkKind>) => piece.kinds.some((kind) => kind === "blankGaps" || kind === "hardWraps");

function paint(text: string, pieces: readonly Piece<MarkKind>[], lit: MarkKind | null, leaving: ReadonlySet<MarkKind> | null): ReactNode[] {
  const nodes: ReactNode[] = [];
  let at = 0;
  pieces.forEach((piece, index) => {
    if (piece.from > at) nodes.push(text.slice(at, piece.from));
    const words = text.slice(piece.from, piece.to);
    const about = {
      "data-kinds": piece.kinds.join(" "),
      "data-lit": (lit && piece.kinds.includes(lit)) || undefined,
      "data-leaving": (leaving && piece.kinds.every((kind) => leaving.has(kind))) || undefined,
      style: { "--n": Math.min(index, 60) } as CSSProperties,
    };
    if (isBreak(piece) && !words.trim()) {
      // One bar per line break, at the start of a blank line and at the end of any other.
      words.split(/(?<=\n)/).forEach((part, count) => {
        nodes.push(<i key={`${index}-${count}`} {...about} />, part);
      });
    } else {
      nodes.push(
        <mark key={index} {...about} data-pin={(piece.kinds.includes("hidden") && isBare(words)) || undefined}>
          {words}
        </mark>,
      );
    }
    at = piece.to;
  });
  // The last line break of a text only makes a line when something follows it.
  nodes.push(`${text.slice(at)}\u200b`);
  return nodes;
}

const nothing: readonly MarkLayer[] = [];

/**
 * A text box that can carry highlighter marks. The visible words are drawn by a layer of their own
 * that lies exactly under the box: the box has the caret, the selection and the keyboard.
 */
export function Sheet({ label, text, onType, onReplace, layers = nothing, lit = null, leaving = null, entrance, placeholder, even, className = "", field, children }: {
  /** Names the box for people who do not see it, already translated. */
  label: string;
  text: string;
  /** Without it the sheet can be read, selected and copied, not changed. */
  onType?: (text: string) => void;
  /** For a text too long to type into: what is pasted takes the place of all of it. */
  onReplace?: (text: string) => void;
  layers?: readonly MarkLayer[];
  lit?: MarkKind | null;
  leaving?: ReadonlySet<MarkKind> | null;
  /** Draw the marks one after the other when the sheet first appears. */
  entrance?: boolean;
  placeholder?: string;
  /** Letters of one width, for texts in which columns matter. */
  even?: boolean;
  className?: string;
  field?: RefObject<HTMLTextAreaElement | null>;
  children?: ReactNode;
}) {
  const marked = text.length <= markedLength;
  const pieces = useMemo(() => (marked ? flatten(layers, text.length) : []), [marked, layers, text.length]);
  return (
    <div className={`${s.paper} ${className}`} data-even={even || undefined}>
      <div className={s.scroll} data-sheet="">
        {marked ? (
          <div aria-hidden="true" translate="no" dir="auto" className={`${s.words} ${s.layer}`} data-entrance={entrance || undefined}>
            {paint(text, pieces, lit, leaving)}
          </div>
        ) : null}
        <textarea
          ref={field}
          translate="no"
          dir="auto"
          className={`${s.words} ${s.field}`}
          data-bare={!marked || undefined}
          aria-label={label}
          value={text}
          readOnly={!onType}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={onType ? (event) => onType(event.target.value) : undefined}
          onPaste={
            onType || !onReplace
              ? undefined
              : (event) => {
                  const pasted = event.clipboardData.getData("text/plain");
                  if (!pasted) return;
                  event.preventDefault();
                  onReplace(pasted);
                }
          }
        />
      </div>
      {children}
    </div>
  );
}

/** Bring a place in the text into view, and by default put the caret there. */
export function showPlace(field: HTMLTextAreaElement | null, from: number, to: number, select = true): void {
  if (!field) return;
  if (select) {
    field.focus({ preventScroll: true });
    field.setSelectionRange(from, to);
  }
  const scroll = field.closest<HTMLElement>("[data-sheet]");
  const layer = field.previousElementSibling;
  if (!scroll || !(layer instanceof HTMLElement)) return;
  // The box cannot say where its words are, the layer under it can.
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  let left = from;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.nodeValue?.length ?? 0;
    if (left < length) {
      const range = document.createRange();
      range.setStart(node, left);
      range.setEnd(node, Math.min(length, left + Math.max(1, to - from)));
      const place = range.getBoundingClientRect();
      const box = scroll.getBoundingClientRect();
      if (place.top < box.top + 24 || place.bottom > box.bottom - 24) scroll.scrollBy({ top: place.top - box.top - box.height / 3, behavior: glide() });
      const visible = window.innerHeight;
      if (place.top < 80 || place.bottom > visible - 90) window.scrollBy({ top: place.top - visible / 2, behavior: glide() });
      return;
    }
    left -= length;
  }
}
