/** A small ZIP writer: files are stored as they are, names are UTF-8. Enough for a folder of texts. */

const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Two files may not share a name: "notes.txt" becomes "notes (2).txt". */
export function uniqueNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ending = dot > 0 ? name.slice(dot) : "";
    let out = name;
    for (let n = 2; used.has(out.toLowerCase()); n++) out = `${stem} (${n})${ending}`;
    used.add(out.toLowerCase());
    return out;
  });
}

export function zip(entries: readonly ZipEntry[], when: Date = new Date()): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const year = Math.max(1980, Math.min(2107, when.getFullYear()));
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((year - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const names = uniqueNames(entries.map((entry) => entry.name)).map((name) => encoder.encode(name));
  const size = entries.reduce((sum, entry, i) => sum + 30 + 46 + names[i].length * 2 + entry.data.length, 22);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];
  const sums = entries.map((entry) => crc32(entry.data));
  let at = 0;

  // What the two headers of a file have in common, from "version needed" to the length of the name.
  const shared = (from: number, i: number) => {
    view.setUint16(from, 20, true);
    view.setUint16(from + 2, 0x0800, true); // names are UTF-8
    view.setUint16(from + 4, 0, true); // stored, not compressed
    view.setUint16(from + 6, time, true);
    view.setUint16(from + 8, date, true);
    view.setUint32(from + 10, sums[i], true);
    view.setUint32(from + 14, entries[i].data.length, true);
    view.setUint32(from + 18, entries[i].data.length, true);
    view.setUint16(from + 22, names[i].length, true);
  };
  entries.forEach((entry, i) => {
    offsets.push(at);
    view.setUint32(at, 0x04034b50, true);
    shared(at + 4, i);
    out.set(names[i], at + 30);
    out.set(entry.data, at + 30 + names[i].length);
    at += 30 + names[i].length + entry.data.length;
  });
  const directory = at;
  entries.forEach((_, i) => {
    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, 20, true);
    shared(at + 6, i);
    view.setUint32(at + 42, offsets[i], true);
    out.set(names[i], at + 46);
    at += 46 + names[i].length;
  });
  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, entries.length, true);
  view.setUint16(at + 10, entries.length, true);
  view.setUint32(at + 12, at - directory, true);
  view.setUint32(at + 16, directory, true);
  return out;
}
