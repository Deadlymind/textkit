import Link from "next/link";
import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site";
import { getTool, spelledOut, toolHref, tools, type ToolSlug } from "@/lib/tools";
import s from "./tool-page.module.css";
import { FavouriteButton, ToolTabs } from "./tool-tabs";

/** The frame of a tool page: the other tools, the tool at work, and what there is to know about it. */
export function ToolPage({ slug, children }: { slug: ToolSlug; children: ReactNode }) {
  const tool = getTool(slug);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${tool.heading} · ${siteConfig.name}`,
    url: `${siteConfig.url}${toolHref(slug)}`,
    description: tool.description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    featureList: tool.features,
  };
  const at = tools.indexOf(tool);
  // The three that follow in the list, so that every tool is recommended somewhere.
  const next = [1, 2, 3].map((step) => tools[(at + step) % tools.length]);
  return (
    <div className={`${s.page} wrap`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <ToolTabs slug={slug} />
      <header className={s.top}>
        <div className={s.title}>
          <h1>{tool.heading}</h1>
          <FavouriteButton slug={slug} />
        </div>
        <p>{tool.intro}</p>
      </header>
      {children}
      <section className={s.about} aria-labelledby="about-title">
        <h2 id="about-title">Good to know</h2>
        <div className={s.details}>
          {tool.details.map((detail) => (
            <div key={detail.title}>
              <h3>{detail.title}</h3>
              <p>{detail.body}</p>
            </div>
          ))}
        </div>
        <div className={s.can}>
          <h3>What it can do</h3>
          <ul>
            {tool.features.map((feature) => (
              <li key={feature} translate={spelledOut.has(feature) ? "no" : undefined}>
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <nav className={s.next} aria-labelledby="next-title">
        <h2 id="next-title">Your text comes with you when you switch.</h2>
        <ul>
          {next.map((other) => (
            <li key={other.slug}>
              <Link href={toolHref(other.slug)}>
                <strong>{other.heading}</strong>
                <span>{other.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p>
          <Link href="/tools/">All tools from A to Z</Link>
        </p>
      </nav>
    </div>
  );
}
