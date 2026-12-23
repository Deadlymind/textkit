/** Finding HTML in a text and taking it out, without mistaking "a<b" or "List<String>" for it. */
import { aroundCode, maskCode } from "./code";
import { locate } from "./marks";
import type { Span } from "./sentences";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", hellip: "…",
  mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", sbquo: "‚", bdquo: "„", bull: "•",
  middot: "·", euro: "€", pound: "£", yen: "¥", cent: "¢", deg: "°", times: "×", divide: "÷", laquo: "«",
  raquo: "»", sect: "§", para: "¶", plusmn: "±", frac12: "½", frac14: "¼", frac34: "¾", iexcl: "¡", iquest: "¿",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓", ensp: " ", emsp: " ", thinsp: " ", shy: "", zwnj: "", zwj: "",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", agrave: "à", egrave: "è", igrave: "ì", ograve: "ò",
  ugrave: "ù", acirc: "â", ecirc: "ê", icirc: "î", ocirc: "ô", ucirc: "û", auml: "ä", euml: "ë", iuml: "ï", ouml: "ö",
  uuml: "ü", atilde: "ã", otilde: "õ", ntilde: "ñ", ccedil: "ç", aring: "å", oslash: "ø", aelig: "æ", szlig: "ß",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Agrave: "À", Egrave: "È", Igrave: "Ì", Ograve: "Ò",
  Ugrave: "Ù", Acirc: "Â", Ecirc: "Ê", Icirc: "Î", Ocirc: "Ô", Ucirc: "Û", Auml: "Ä", Euml: "Ë", Iuml: "Ï", Ouml: "Ö",
  Uuml: "Ü", Atilde: "Ã", Otilde: "Õ", Ntilde: "Ñ", Ccedil: "Ç", Aring: "Å", Oslash: "Ø", AElig: "Æ",
};

/** Old pages number the marks of Windows-1252, and browsers read them that way: &#146; is an apostrophe. */
const WINDOWS_1252 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

const ENTITY = /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;

/** Turn &amp;, &#8217; and &#x2019; style entities into the characters they stand for. */
export function decodeEntities(text: string): string {
  return text.replace(ENTITY, (whole, code: string) => {
    if (code[0] === "#") {
      const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(point) || point <= 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return whole;
      return point >= 0x80 && point <= 0x9f ? WINDOWS_1252[point - 0x80] : String.fromCodePoint(point);
    }
    // Own entries only: &constructor; used to print the source of a built-in function.
    const named = (key: string) => (Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : undefined);
    return named(code) ?? named(code.toLowerCase()) ?? whole;
  });
}

const BLOCKS = new Set(
  "p div h1 h2 h3 h4 h5 h6 li tr blockquote section article aside main nav header footer ul ol dl table pre dd dt figure figcaption address form fieldset title option".split(" "),
);
/** Tags that people write without an end or without attributes. All others need one of both. */
const ALONE = new Set("p li td th tr dt dd option thead tbody tfoot div html head body br hr wbr".split(" "));
const OTHERS =
  "a abbr acronym area audio b base bdi bdo big button canvas caption center cite code col colgroup data datalist del details dfn dialog em embed " +
  "font frame frameset i iframe img input ins kbd label legend link map mark menu meta meter noscript object optgroup output param picture progress " +
  "q rp rt ruby s samp script select slot small source span strike strong style sub summary sup svg template textarea time track tt u var video";
const KNOWN = new Set([...BLOCKS, ...ALONE, ...OTHERS.split(" ")]);
/** Attributes that stand without a value. */
const SWITCHES = new Set(
  "allowfullscreen async autofocus autoplay checked contenteditable controls crossorigin default defer disabled download draggable hidden inert ismap itemscope loop multiple muted nomodule noshade novalidate nowrap open playsinline readonly required reversed selected".split(" "),
);

// Attributes may hold a > of their own inside quotes; the second form is for tags whose quotes are never closed.
const TAG =
  /<(\/?)([a-z][a-z0-9:-]*)((?:\s(?:[^<>"']|"[^"]{0,4000}"|'[^']{0,4000}')*)?)(\/?)>|<(\/?)([a-z][a-z0-9:-]*)((?:\s[^<>]*)?)(\/?)>|<!doctype[^>]*>/gi;
const ATTRIBUTE = /([^\s=>"'/]+)(\s*=\s*(?:"[^"]*"?|'[^']*'?|[^\s>]+))?/g;

/**
 * Comments, and what stands inside scripts, styles and templates: none of it is for readers. Found
 * step by step, because a pattern would search up to the end of the text from every start that has no end.
 */
function unreadParts(html: string): (Span & { comment: boolean })[] {
  const parts: (Span & { comment: boolean })[] = [];
  if (!html.includes("<")) return parts;
  const opener = /<!--|<(script|style|noscript|template)(?=[\s/>])/gi;
  /** What is never closed any more. */
  const open = new Set<string>();
  for (let start = opener.exec(html); start; start = opener.exec(html)) {
    const name = start[1]?.toLowerCase() ?? "--";
    if (open.has(name)) continue;
    const inside = name === "--" ? opener.lastIndex : html.indexOf(">", opener.lastIndex) + 1;
    if (!inside) break;
    const closer = name === "--" ? /-->/g : new RegExp(`</${name}\\s*>`, "gi");
    closer.lastIndex = inside;
    if (closer.exec(html)) {
      parts.push({ from: start.index, to: closer.lastIndex, comment: name === "--" });
      opener.lastIndex = closer.lastIndex;
    } else open.add(name);
  }
  return parts;
}

/** The names of the tags that are opened and closed in a text. */
export interface Pairs {
  opened: ReadonlySet<string>;
  closed: ReadonlySet<string>;
}

export function tagPairs(text: string): Pairs {
  const opened = new Set<string>();
  const closed = new Set<string>();
  for (const [, slash, name] of text.matchAll(/<(\/?)([a-z][a-z0-9:-]*)(?=[\s/>])/gi)) (slash ? closed : opened).add(name.toLowerCase());
  return { opened, closed };
}

/**
 * Whether something in angle brackets is a tag. "Jane <jane@example.com>", "a<b and c>d", "List<String>"
 * and "Dear <name>" are text, and so is "use <b> for bold": a tag has an end, attributes, or needs neither.
 */
function isTag(closing: boolean, name: string, attributes: string, { opened, closed }: Pairs): boolean {
  if (closing) return KNOWN.has(name) || opened.has(name);
  const given = attributes.replace(/\/$/, "").trim();
  if (!given) return ALONE.has(name) || closed.has(name) || (KNOWN.has(name) && attributes.endsWith("/"));
  if (/=\s*["']/.test(given)) return true;
  if (!KNOWN.has(name) && !closed.has(name)) return false;
  return [...given.matchAll(ATTRIBUTE)].every(([, attribute, value]) => value !== undefined || SWITCHES.has(attribute.toLowerCase()));
}

interface Tag extends Span {
  name: string;
  closing: boolean;
}

/** "Wrapped in <p> tags": one opening tag in the middle of a sentence is a word about HTML. */
function isMentioned(html: string, from: number, to: number, { opened, closed }: Pairs): boolean {
  if (closed.size > 0 || opened.size > 1 || !/^<[a-z]\w*>$/i.test(html.slice(from, to)) || /^<(?:br|hr|wbr)>$/i.test(html.slice(from, to))) return false;
  if (html.indexOf("<") !== from || html.includes("<", to)) return false;
  return /[\p{L}\p{M}\p{N},][^\S\n]+["'“„«‹(]*$/u.test(html.slice(Math.max(0, from - 20), from)) && /^(?:[-"'”’»›),.!?]|[^\S\n]+[^\p{Lu}\s])/u.test(html.slice(to, to + 12));
}

function tagsOf(html: string, pairs: Pairs, limit = Infinity): Tag[] {
  const tags: Tag[] = [];
  if (!html.includes("<")) return tags;
  for (const match of html.matchAll(TAG)) {
    const [whole, slash, name, attributes, end, slash2, name2, attributes2, end2] = match;
    const closing = Boolean(slash ?? slash2);
    const tag = (name ?? name2 ?? "").toLowerCase();
    if (tag && !isTag(closing, tag, `${attributes ?? attributes2 ?? ""}${end ?? end2 ?? ""}`, pairs)) continue;
    if (isMentioned(html, match.index, match.index + whole.length, pairs)) continue;
    tags.push({ from: match.index, to: match.index + whole.length, name: tag, closing });
    if (tags.length >= limit) break;
  }
  return tags;
}

/** Where the HTML tags are. Those in code stay what they are. */
export function findTags(text: string, limit = Infinity): Span[] {
  const seen = maskCode(text);
  return tagsOf(seen, tagPairs(seen), limit).map(({ from, to }) => ({ from, to }));
}

/** Everything that `stripHtml` takes out or decodes: tags, comments, scripts and entities. */
export function findMarkup(text: string, limit = Infinity): Span[] {
  const seen = maskCode(text);
  const entities = locate(seen, ENTITY, limit).filter(({ from, to }) => decodeEntities(text.slice(from, to)) !== text.slice(from, to));
  return [...unreadParts(seen).map(({ from, to }) => ({ from, to })), ...findTags(text, limit), ...entities].sort((a, b) => a.from - b.from).slice(0, limit);
}

/**
 * Remove markup and keep the readable text. Paragraphs, list items and <br> become line breaks, and
 * the cells of a table are kept apart by tabs. The indentation of the source goes, that of <pre> stays.
 */
export function stripHtml(html: string, pairs?: Pairs): { text: string; tags: number } {
  let tags = 0;
  const text = aroundCode(html, (whole) => {
    const unread = unreadParts(whole);
    tags += unread.filter(({ comment }) => !comment).length;
    const source = [0, ...unread.map(({ to }) => to)].map((from, index) => whole.slice(from, unread[index]?.from)).join("");
    const page = /^\s*<[!a-z]/i.test(source);
    const done: string[] = [];
    let line = "";
    let at = 0;
    let kept = 0;
    const write = (words: string) => {
      const cut = words.lastIndexOf("\n") + 1;
      if (cut) done.push(line, words.slice(0, cut));
      line = cut ? words.slice(cut) : line + words;
    };
    const add = (words: string) => write(page && !kept ? (line ? words : words.replace(/^[ \t]+/, "")).replace(/\n[ \t]+/g, "\n") : words);
    const found = tagsOf(source, pairs ?? tagPairs(source));
    found.forEach(({ from, to, name, closing }, index) => {
      if (from < at) return;
      tags += 1;
      const block = BLOCKS.has(name) || name === "br" || name === "hr";
      const before = source.slice(at, from);
      // The indentation in front of a tag belongs to the source and not to the text.
      add(block && !kept ? before.replace(/(^|\n)[ \t]+$/, "$1") : before);
      at = to;
      if (name === "pre") kept = Math.max(0, kept + (closing ? -1 : 1));
      if (name === "br" || name === "hr" || (block && closing)) write("\n");
      else if (closing && (name === "td" || name === "th")) {
        const next = found[index + 1];
        if (next && !next.closing && (next.name === "td" || next.name === "th") && !source.slice(to, next.from).trim()) {
          write("\t");
          at = next.from;
        }
      } else if (block && line.trim()) {
        // Text right before a block ends its own line: "Intro<p>para</p>", "<li>Parent<ul>…".
        line = line.trimEnd();
        write("\n");
      }
    });
    add(source.slice(at));
    return decodeEntities(done.join("") + line);
  });
  return { text, tags };
}
