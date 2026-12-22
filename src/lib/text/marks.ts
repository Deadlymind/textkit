import type { Span } from "./sentences";

/** Where a pattern finds something, at most `limit` times. */
export function findAll(text: string, pattern: RegExp, limit = Infinity): Span[] {
  const places: Span[] = [];
  for (const match of text.matchAll(pattern)) {
    if (places.length >= limit) break;
    places.push({ from: match.index, to: match.index + match[0].length });
  }
  return places;
}

/** Places of one kind, in the order of the text. */
export interface Layer<K extends string = string> {
  kind: K;
  places: readonly Span[];
}

/** A piece of the text with every kind of mark that lies on it. Pieces never overlap. */
export interface Piece<K extends string = string> extends Span {
  kinds: K[];
}

/** Cut marks that lie on top of each other into pieces that do not, so they can be drawn one after the other. */
export function flatten<K extends string>(layers: readonly Layer<K>[], length: number): Piece<K>[] {
  const edges: { at: number; kind: K; opens: boolean }[] = [];
  for (const { kind, places } of layers) {
    for (const place of places) {
      const from = Math.max(0, place.from);
      const to = Math.min(length, place.to);
      if (to <= from) continue;
      edges.push({ at: from, kind, opens: true }, { at: to, kind, opens: false });
    }
  }
  edges.sort((a, b) => a.at - b.at);
  const open = new Map<K, number>();
  const pieces: Piece<K>[] = [];
  let from = 0;
  for (const edge of edges) {
    if (edge.at > from && open.size) pieces.push({ from, to: edge.at, kinds: [...open.keys()] });
    from = edge.at;
    const count = (open.get(edge.kind) ?? 0) + (edge.opens ? 1 : -1);
    if (count > 0) open.set(edge.kind, count);
    else open.delete(edge.kind);
  }
  return pieces;
}

/**
 * Take marks along while somebody types and the text has not been read again yet: what stands before
 * the change stays, what stands behind it moves with its words, and what was changed loses its mark.
 */
export function carry(places: readonly Span[], before: string, after: string): Span[] {
  if (before === after) return [...places];
  const most = Math.min(before.length, after.length);
  let start = 0;
  while (start < most && before.charCodeAt(start) === after.charCodeAt(start)) start += 1;
  let end = 0;
  while (end < most - start && before.charCodeAt(before.length - 1 - end) === after.charCodeAt(after.length - 1 - end)) end += 1;
  const shift = after.length - before.length;
  const moved: Span[] = [];
  for (const place of places) {
    if (place.to <= start) moved.push(place);
    else if (place.from >= before.length - end) moved.push({ from: place.from + shift, to: place.to + shift });
  }
  return moved;
}
