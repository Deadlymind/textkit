/** Text files come in many encodings. This finds out which one it is instead of showing question marks. */

/** What people used before UTF-8, by the language of the page. */
const OLD_ENCODINGS: Record<string, string> = {
  pl: "windows-1250",
  ru: "windows-1251",
  uk: "windows-1251",
  tr: "windows-1254",
  ar: "windows-1256",
  ur: "windows-1256",
  vi: "windows-1258",
  ja: "shift_jis",
  ko: "euc-kr",
  zh: "gb18030",
};

export interface Decoded {
  text: string;
  /** Named only when it was not UTF-8. */
  encoding?: string;
  /** It began with the byte order mark of UTF-8, which Excel and others look for. */
  mark?: true;
}

/** Null when the bytes are not a text at all. */
export function decodeText(bytes: Uint8Array, language = "en"): Decoded | null {
  const read = (encoding: string, from = 0) => new TextDecoder(encoding).decode(bytes.subarray(from));
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { text: read("utf-8", 3), mark: true };
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: read("utf-16le", 2), encoding: "UTF-16" };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: read("utf-16be", 2), encoding: "UTF-16" };

  // UTF-16 without a mark: every other byte of ordinary Western text is zero.
  const start = bytes.subarray(0, 4000);
  let even = 0;
  let odd = 0;
  start.forEach((byte, i) => {
    if (byte !== 0) return;
    if (i % 2) odd += 1;
    else even += 1;
  });
  if (even + odd > 0) {
    const half = start.length / 2;
    if (odd > half * 0.6 && even < half * 0.05) return { text: read("utf-16le"), encoding: "UTF-16" };
    if (even > half * 0.6 && odd < half * 0.05) return { text: read("utf-16be"), encoding: "UTF-16" };
    return null;
  }

  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    const encoding = OLD_ENCODINGS[language] ?? "windows-1252";
    const text = read(encoding);
    // Pictures and programs are full of control codes, texts are not.
    const odd = text.slice(0, 4000).match(/[\u0000-\u0008\u000e-\u001a\u001c-\u001f]/g)?.length ?? 0;
    return odd > Math.min(4000, text.length) * 0.02 ? null : { text, encoding: encoding === "windows-1252" ? "Windows-1252" : encoding };
  }
}
