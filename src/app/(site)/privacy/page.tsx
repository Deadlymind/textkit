import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { DesignNote } from "@/design/DesignSwitch";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "TextKit processes your text entirely in your browser. No uploads, no accounts, no database and no tracking.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
  {
    title: "The short version",
    body: [
      "TextKit never receives your text. Everything you type, paste or open is processed by code running inside your own browser tab. There are no servers that handle text, no database and no user accounts.",
    ],
  },
  {
    title: "What happens to your text",
    body: [
      "When you type, paste, drop or open a file, your browser hands the text to the page using the standard input, Clipboard and File APIs. The tools then work on it in a background thread (a Web Worker) on your device.",
      "Results are shown in the page. Copy places them on your clipboard, and Download saves them through your browser's normal download mechanism. Files you open are never modified.",
    ],
  },
  {
    title: "Data we collect",
    body: [
      "TextKit does not collect, store or transmit your text, your files, their names or any personal information.",
      "The site is delivered as static files. Like any website, the hosting provider that serves those files may keep standard technical access logs (such as IP address, browser type and time of request) for security and reliability. These logs never contain your text.",
    ],
  },
  {
    title: "Cookies and browser storage",
    body: [
      "TextKit does not use tracking or advertising cookies. Your light or dark theme preference is saved in your browser's local storage.",
      "So that a reload or a move between tools does not lose your work, the text you are working on is kept in your browser's session storage. Session storage belongs to a single tab, is never sent over the network, and is cleared when you close the tab. Texts longer than 500,000 characters are kept in memory only. Use Clear on any input box to remove the text straight away.",
    ],
  },
  {
    title: "Clipboard access",
    body: [
      "Pasting with Ctrl+V or ⌘V only gives TextKit what you paste. The Paste button asks your browser for permission to read the clipboard when you press it; the clipboard is never read in the background.",
    ],
  },
  {
    title: "Third parties",
    body: [
      "No third-party analytics, advertising or tracking scripts are loaded. The tools use only code that is bundled with the site and runs locally, and the fonts are served from the same site rather than from a font service.",
    ],
  },
  {
    title: "Working offline",
    body: [
      "Once a tool page has loaded you can disconnect from the internet and keep working. This is a simple way to check that nothing is sent anywhere.",
    ],
  },
  {
    title: "Changes to this policy",
    body: ["If this policy changes, the updated version will be published on this page with a new revision date."],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="font-mono text-sm font-medium text-brand">Privacy</p>
      <h1 className="mt-2 text-5xl tracking-tight sm:text-6xl">Privacy policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: December 18, 2026</p>
      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 p-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />
        <p className="text-[15px]">
          <strong>Your text stays on your device.</strong> TextKit has no backend: it cannot see, store or share what you
          write.
        </p>
      </div>
      <div className="mt-10 space-y-10">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-3xl tracking-tight">{s.title}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.title === "Cookies and browser storage" ? <DesignNote /> : null}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
