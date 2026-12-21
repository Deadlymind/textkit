import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/lib/site";
import { getTool, toolHref, tools, type ToolSlug } from "@/lib/tools";
import { ToolIcon } from "./tool-icon";
import { ToolNav } from "./tool-nav";

export function toolMetadata(slug: ToolSlug): Metadata {
  const tool = getTool(slug);
  const path = toolHref(slug);
  return {
    title: tool.title,
    description: tool.description,
    alternates: { canonical: path },
    openGraph: { title: `${tool.title} · ${siteConfig.name}`, description: tool.description, url: path, type: "website", images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: `${tool.title} · ${siteConfig.name}`, description: tool.description, images: ["/og.png"] },
  };
}

/** Shared frame for a tool page: heading, tool tabs, the tool itself, then notes and related tools. */
export function ToolPage({ slug, children }: { slug: ToolSlug; children: React.ReactNode }) {
  const tool = getTool(slug);
  const jsonLd = {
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
  const others = tools.filter((t) => t.slug !== slug);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="font-mono text-xs text-muted-foreground">
        <ol className="flex items-center gap-1.5">
          <li><Link href="/" className="hover:text-foreground">TextKit</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/tools/" className="hover:text-foreground">Tools</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">{tool.name}</li>
        </ol>
      </nav>
      <header className="mt-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl tracking-tight sm:text-5xl">{tool.heading}</h1>
          <p className="mt-2 text-muted-foreground">{tool.intro}</p>
        </div>
        <p className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-brand" /> Runs in your browser. Your text is never uploaded.
        </p>
      </header>
      <div className="mt-6">
        <ToolNav />
      </div>
      <div className="mt-4">{children}</div>

      <section aria-labelledby="about-tool" className="mt-16 grid gap-10 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 id="about-tool" className="text-3xl tracking-tight">
            How it works
          </h2>
          <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {tool.details.map((detail) => (
              <div key={detail.title} className="border-s-2 border-brand/50 ps-4">
                <h3 className="font-medium">{detail.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{detail.body}</p>
              </div>
            ))}
            <div className="border-s-2 border-brand/50 ps-4">
              <h3 className="font-medium">What it can do</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {tool.features.map((feature) => (
                  <li key={feature} className="max-w-full [overflow-wrap:anywhere] rounded-md border bg-card px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <aside aria-labelledby="more-tools">
          <h2 id="more-tools" className="text-3xl tracking-tight">
            More tools
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">Your text comes with you when you switch.</p>
          <ul className="mt-4 divide-y rounded-xl border bg-card">
            {others.map((other) => (
              <li key={other.slug}>
                <Link href={toolHref(other.slug)} className="group flex items-center gap-3 px-3 py-2.5 text-sm outline-none hover:bg-muted/60 focus-visible:bg-muted/60">
                  <ToolIcon slug={other.slug} className="size-4 shrink-0 text-brand" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{other.heading}</span>
                  </span>
                  <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </div>
  );
}
