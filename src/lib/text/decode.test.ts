import { describe, expect, it } from "vitest";
import { decodeText } from "./decode";

const bytes = (...values: number[]) => new Uint8Array(values);
const utf16 = (text: string, little: boolean) => {
  const out = new Uint8Array(text.length * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < text.length; i++) view.setUint16(i * 2, text.charCodeAt(i), little);
  return out;
};

describe("decodeText", () => {
  it("reads UTF-8 with and without a mark", () => {
    expect(decodeText(new TextEncoder().encode("Käse 🥧"))).toEqual({ text: "Käse 🥧" });
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x68, 0x69))).toEqual({ text: "hi", mark: true });
    expect(decodeText(bytes())).toEqual({ text: "" });
  });

  it("reads UTF-16 with and without a mark", () => {
    expect(decodeText(bytes(0xff, 0xfe, 0x68, 0, 0x69, 0))).toEqual({ text: "hi", encoding: "UTF-16" });
    expect(decodeText(utf16("A list of pies for Thursday", true))).toEqual({ text: "A list of pies for Thursday", encoding: "UTF-16" });
    expect(decodeText(utf16("A list of pies for Thursday", false))).toEqual({ text: "A list of pies for Thursday", encoding: "UTF-16" });
  });

  it("reads old Western and Cyrillic files", () => {
    expect(decodeText(bytes(0x4b, 0xe4, 0x73, 0x65))).toEqual({ text: "Käse", encoding: "Windows-1252" });
    expect(decodeText(bytes(0xcf, 0xe8, 0xf0, 0xee, 0xe3), "ru")).toEqual({ text: "Пирог", encoding: "windows-1251" });
  });

  it("refuses what is not a text", () => {
    expect(decodeText(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d))).toBeNull();
    expect(decodeText(Uint8Array.from({ length: 400 }, (_, i) => (i * 37) % 255 || 1))).toBeNull();
  });
});
