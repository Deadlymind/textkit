"use client";

import { memo, useMemo, type CSSProperties, type ReactNode, type RefObject } from "react";
import { glide } from "@/lib/motion";
import type { FindingKind } from "@/lib/text/findings";
import { flatten, partsOf, type Layer, type Part, type Piece } from "@/lib/text/marks";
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

interface PaintedProps extends Part<MarkKind> {
  lit: MarkKind | null;
  leaving: ReadonlySet<MarkKind> | null;
}

/** A few paragraphs with their marks. They are only drawn again when something about them has changed. */
const Painted = memo(
  function Painted({ text, pieces, before, lit, leaving }: PaintedProps) {
    return <span>{paint(text, pieces, before, lit, leaving)}</span>;
  },
  (a, b) =>
    a.text === b.text &&
    a.before === b.before &&
    a.lit === b.lit &&
    a.leaving === b.leaving &&
    a.pieces.length === b.pieces.length &&
    a.pieces.every((piece, index) => {
      const other = b.pieces[index];
      return piece.from === other.from && piece.to === other.to && piece.kinds.join() === other.kinds.join();
    }),
);

function PaintedText({ text, pieces, lit, leaving }: { text: string; pieces: readonly Piece<MarkKind>[]; lit: MarkKind | null; leaving: ReadonlySet<MarkKind> | null }) {
  // A part is known by its words: a new line at the top moves the others without drawing them again.
  const seen = new Map<string, number>();
  return partsOf(text, pieces).map((part) => {
    const twin = seen.get(part.text) ?? 0;
    seen.set(part.text, twin + 1);
    const holds = (test: (kind: MarkKind) => boolean) => part.pieces.some((piece) => piece.kinds.some(test));
    return (
      <Painted
        key={`${twin} ${part.text}`}
        {...part}
        before={Math.min(60, part.before)}
        lit={lit && holds((kind) => kind === lit) ? lit : null}
        leaving={leaving && holds((kind) => leaving.has(kind)) ? leaving : null}
      />
    );
  });
}

function paint(text: string, pieces: readonly Piece<MarkKind>[], before: number, lit: MarkKind | null, leaving: ReadonlySet<MarkKind> | null): ReactNode[] {
  const nodes: ReactNode[] = [];
  let at = 0;
  pieces.forEach((piece, index) => {
    if (piece.from > at) nodes.push(text.slice(at, piece.from));
    const words = text.slice(piece.from, piece.to);
    const about = {
      "data-kinds": piece.kinds.join(" "),
      "data-lit": (lit && piece.kinds.includes(lit)) || undefined,
      "data-leaving": (leaving && piece.kinds.every((kind) => leaving.has(kind))) || undefined,
      style: { "--n": Math.min(before + index, 60) } as CSSProperties,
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
  if (at < text.length) nodes.push(text.slice(at));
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
            <PaintedText text={text} pieces={pieces} lit={lit} leaving={leaving} />
            {/* The last line break of a text only makes a line when something follows it. */}
            {"\u200b"}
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
