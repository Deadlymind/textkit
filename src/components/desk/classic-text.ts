import { fromClassic } from "@/kit";
import { evenEnds } from "@/lib/text/ends";
import { classicKeys } from "./desk-wait";

/** The name under which the kit remembers what has come over from there. */
export const CLASSIC = "desk";

/** What the classic design keeps for this tab. It belongs to that design, so here it is only read. */
export interface ClassicText {
  text: string;
  /** The second text of the comparison. */
  other: string | null;
}

/** What somebody has written there. A sample of that design is nobody's work. */
function written(key: string): string | null {
  const text = sessionStorage.getItem(key);
  return text && !sessionStorage.getItem(`${key}:sample`) ? evenEnds(text) : null;
}

export function classicText(): ClassicText | null {
  try {
    const text = written(classicKeys.text);
    return text === null ? null : { text, other: written(classicKeys.other) };
  } catch {
    // Storage can be blocked, for both designs.
    return null;
  }
}

const look = (found: ClassicText | null) => fromClassic(CLASSIC, found ? [JSON.stringify(found)] : [], String);

/** False for a text that has been worked on here already and is still the same over there. */
export const isNews = (found: ClassicText): boolean => look(found).news.length > 0;

/** From now on this text is no news any more. With null everything is news again. */
export const takeOver = (found: ClassicText | null): void => look(found).taken();

/** For the button that removes everything this browser keeps. */
export function forgetClassic(): void {
  try {
    for (const key of Object.values(classicKeys)) for (const name of [key, `${key}:sample`]) sessionStorage.removeItem(name);
  } catch {
    // Then there is nothing in it.
  }
  takeOver(null);
}
