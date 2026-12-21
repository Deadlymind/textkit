"use client";

import { locale, t } from "@/i18n";
import { number } from "./presentation";
import { toast } from "sonner";

/** Largest file the tools will open. Bigger files would make the page itself sluggish. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const TEXT_FILE_ACCEPT =
  ".txt,.md,.markdown,.csv,.tsv,.json,.log,.html,.htm,.xml,.yaml,.yml,.srt,.vtt,.ini,.conf,.sql,.js,.ts,.css,.py,.rtf,text/*";

export function formatBytes(bytes: number): string {
  if (locale() !== "en") {
    if (bytes < 1024) return `${number(bytes)} ${t("bytes")}`;
    if (bytes < 1024 * 1024) return `${number(bytes / 1024, bytes < 10240 ? 1 : 0)} ${t("KB")}`;
    return `${number(bytes / 1048576, 1)} ${t("MB")}`;
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Read a dropped or chosen file as text, with a friendly message when it cannot be used. */
export async function readTextFile(file: File): Promise<string | null> {
  if (file.size > MAX_FILE_BYTES) {
    toast.error(t("{file} is {size}. The limit is {limit}.", { file: file.name, size: formatBytes(file.size), limit: formatBytes(MAX_FILE_BYTES) }));
    return null;
  }
  try {
    const text = await file.text();
    // A NUL character means this is a binary file (an image, a PDF, a Word document…).
    if (text.slice(0, 4000).includes("\u0000")) {
      toast.error(t("{file} does not look like a text file.", { file: file.name }));
      return null;
    }
    // Drop the byte order mark some editors add at the start of a file.
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  } catch {
    toast.error(t("Could not read {file}.", { file: file.name }));
    return null;
  }
}

export async function copyText(text: string, label = "Copied to clipboard"): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
    return true;
  } catch {
    // Older browsers and non-secure pages: fall back to a hidden text box.
    try {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand("copy");
      box.remove();
      if (ok) {
        toast.success(label);
        return true;
      }
    } catch {
      // Fall through to the error below.
    }
    toast.error("Your browser blocked the copy. Select the text and press Ctrl+C.");
    return false;
  }
}

/** Read the clipboard, or return null when the browser does not allow it. */
export async function readClipboard(): Promise<string | null> {
  try {
    return await navigator.clipboard.readText();
  } catch {
    toast.info("Your browser did not allow reading the clipboard. Click in the box and press Ctrl+V.");
    return null;
  }
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast.success(t(`Saved ${filename}`));
}

/** A random 32-bit seed for the generators and the shuffle. */
export function freshSeed(): number {
  const box = new Uint32Array(1);
  crypto.getRandomValues(box);
  return box[0] || 1;
}
