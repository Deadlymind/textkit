import type { Metadata } from "next";
import { AToZ } from "@/components/index/a-to-z";
import { siteConfig, socialImage } from "@/lib/site";
import s from "./index.module.css";

const title = "All text tools";
const description =
  "Browse and search every TextKit tool: word counter, case converter, line sorter and deduplicator, find and replace, text diff, text cleaner, hidden character finder, readability checker, lorem ipsum and slug generators, extractors and transforms.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/tools/" },
  openGraph: { type: "website", siteName: siteConfig.name, title: `${title} · ${siteConfig.name}`, description, url: "/tools/", images: [socialImage] },
};

export default function ToolsPage() {
  return (
    <div className={`${s.page} wrap`}>
      <header>
        <h1>Everything it can do, from A to Z</h1>
        <p>Your text stays with you from one tool to the next, and never leaves this device.</p>
      </header>
      <AToZ />
    </div>
  );
}
