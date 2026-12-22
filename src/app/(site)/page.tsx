import type { Metadata } from "next";
import { Belt } from "@/components/home/belt";
import { Fakes } from "@/components/home/fakes";
import { Proof } from "@/components/home/proof";
import { Rhythm } from "@/components/home/rhythm";
import { ToolIndex } from "@/components/home/tool-index";
import { siteConfig } from "@/lib/site";
import { tools } from "@/lib/tools";
import s from "./home.module.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  url: siteConfig.url,
  description: siteConfig.description,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: tools.map((tool) => tool.heading),
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className={`${s.top} wrap`}>
        <h1>
          <span>Put your text down.</span> <span>It tells you what it needs.</span>
        </h1>
        <Proof />
      </div>
      <ToolIndex />
      <Fakes />
      <Rhythm />
      <Belt />
    </>
  );
}
