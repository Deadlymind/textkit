import type { Metadata } from "next";
import { LastChanged, StoredWork } from "@/components/pages/stored-work";
import { DesignNote } from "@/design/DesignSwitch";
import { siteConfig, socialImage } from "@/lib/site";
import s from "./privacy.module.css";

const title = "Privacy policy";
const description = "TextKit processes your text entirely in your browser. No uploads, no accounts, no database and no tracking.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/privacy/" },
  openGraph: { type: "website", siteName: siteConfig.name, title: `${title} · ${siteConfig.name}`, description, url: "/privacy/", images: [socialImage] },
};

const sections: { title: string; body: string[]; cookie?: boolean }[] = [
  {
    title: "What happens to your text",
    body: [
      "When you type, paste, drop or open a file, your browser hands the text to the page using the standard input, Clipboard and File APIs. The tools then work on it right there, on your device.",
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
    title: "What your browser keeps",
    body: [
      "So that a reload loses nothing, your current work and your preferences stay in this browser's storage: the text on your desk with its steps, the options of the tools, your recipes, your favourites, and the language and theme you chose. None of it is sent over the network, and another browser or another device knows nothing about it.",
      "If you worked on different texts in two tabs, the version of the other tab is kept as well and offered to you for two weeks.",
      "The classic design keeps a text only until its tab is closed. When you change to this design in that tab, the text appears here as well. It is stored here only once you have worked on it here.",
      "“Clear saved work” removes the texts, the options, the recipes and the favourites at once. Deleting the site data of this page in your browser's settings removes the rest as well. In a private window nothing outlives the window.",
    ],
    cookie: true,
  },
  {
    title: "Sending a text to another Loadout app",
    body: ["“Send to…” opens another app of the Loadout family in a new tab and hands it your text directly, from one tab of your browser to the other. It does not pass through a server, and it only happens when you press the button."],
  },
  {
    title: "Clipboard access",
    body: ["Pasting with Ctrl+V or ⌘V only gives TextKit what you paste. The Paste button asks your browser for permission to read the clipboard when you press it; the clipboard is never read in the background."],
  },
  {
    title: "Third parties",
    body: ["No third-party analytics, advertising or tracking scripts are loaded. The tools use only code that is bundled with the site and runs locally, and the fonts are served from the same site rather than from a font service."],
  },
  {
    title: "Working offline",
    body: ["On your first visit the browser keeps a copy of the app itself, so that it opens without a connection. You can disconnect from the internet and keep working. This is a simple way to check that nothing is sent anywhere."],
  },
  {
    title: "Changes to this policy",
    body: ["If this policy changes, the updated version will be published on this page with a new revision date."],
  },
];

export default function PrivacyPage() {
  return (
    <div className={`${s.page} wrap`}>
      <header>
        <h1>Your text never leaves your device.</h1>
        <p>TextKit has no server that could receive it. Everything you type, paste or open is worked on by code inside this browser tab. There are no accounts, no database and no tracking.</p>
      </header>
      <div className={s.columns}>
        <div className={s.kept}>
          <StoredWork />
        </div>
        <div className={s.sections}>
          {sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.cookie ? <DesignNote /> : null}
            </section>
          ))}
          <LastChanged date="2026-12-23" />
        </div>
      </div>
    </div>
  );
}
