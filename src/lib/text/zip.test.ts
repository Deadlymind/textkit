import { describe, expect, it } from "vitest";
import { crc32, uniqueNames, zip } from "./zip";

const encode = (text: string) => new TextEncoder().encode(text);

describe("zip", () => {
  it("computes the known check sum", () => {
    expect(crc32(encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(encode(""))).toBe(0);
  });

  it("writes files that can be found again through the directory at the end", () => {
    const files = [
      { name: "minutes.txt", data: encode("Pie club") },
      { name: "käse/größe.txt", data: encode("Lemon tart ä") },
    ];
    const out = zip(files, new Date(2026, 11, 22, 10, 30, 0));
    const view = new DataView(out.buffer);
    const end = out.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    let at = view.getUint32(end + 16, true);
    expect(at + view.getUint32(end + 12, true)).toBe(end);
    for (const file of files) {
      expect(view.getUint32(at, true)).toBe(0x02014b50);
      const nameLength = view.getUint16(at + 28, true);
      expect(new TextDecoder().decode(out.subarray(at + 46, at + 46 + nameLength))).toBe(file.name);
      expect(view.getUint32(at + 16, true)).toBe(crc32(file.data));
      const local = view.getUint32(at + 42, true);
      expect(view.getUint32(local, true)).toBe(0x04034b50);
      const start = local + 30 + view.getUint16(local + 26, true);
      expect(out.subarray(start, start + view.getUint32(at + 24, true))).toEqual(file.data);
      at += 46 + nameLength;
    }
    // 22 December 2026, half past ten.
    expect(view.getUint16(12, true)).toBe((46 << 9) | (12 << 5) | 22);
    expect(view.getUint16(10, true)).toBe((10 << 11) | (30 << 5));
  });

  it("gives files with the same name different ones", () => {
    expect(uniqueNames(["a.txt", "A.txt", "a.txt", "b", "b"])).toEqual(["a.txt", "A (2).txt", "a (3).txt", "b", "b (2)"]);
  });
});
