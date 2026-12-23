/** Code inside a text: blocks between ``` or ~~~ and `short pieces`. Their gaps, quotes and line breaks mean something. */

const FENCED = /^ {0,3}(([`~])\2{2,})(?!\2)(?:(?<=~)[^\n]*|[^`\n]*)\n(?:[\s\S]*?\n)?? {0,3}\1\2*[ \t]*$/gm;
/** Not in "it`s a dog`s life", where somebody types the mark for an apostrophe. */
const PIECE = /(?<![\p{L}\p{N}`])(`{1,2})(?!`)[^\n]{0,2000}?[^`\n]\1(?![\p{L}\p{N}`])/gu;

/** What stands for a block of code and for a piece of it. Both are characters that no text has by itself. */
const BLOCK = "\ue000";
const INLINE = "\ue001";

/**
 * The text with its code blotted out, so that a search for gaps or quotes passes it by. It is as long
 * as the text itself, so every place in it is the same place there. A block becomes a single line.
 */
export function maskCode(text: string): string {
  if (!/`|~~~/.test(text)) return text;
  return text.replace(FENCED, (code) => BLOCK.repeat(code.length)).replace(PIECE, (code) => INLINE.repeat(code.length));
}

/** Work on a text without touching its code. Unlike `maskCode`, for changes that move the rest around. */
export function aroundCode(text: string, change: (text: string) => string): string {
  if (!/`|~~~/.test(text) || text.includes(BLOCK)) return change(text);
  const codes: string[] = [];
  const keep = (code: string) => `${BLOCK}${codes.push(code) - 1}${BLOCK}`;
  return change(text.replace(FENCED, keep).replace(PIECE, keep)).replace(/\ue000(\d+)\ue000/g, (_, index: string) => codes[Number(index)]);
}
