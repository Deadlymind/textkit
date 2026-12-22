import Link from "next/link";
import { ArrowRight, ArrowUpRight, Cpu, FileText, ShieldCheck, Workflow } from "lucide-react";
import { StartBox } from "@/components/landing/start-box";
import { LocalizedCopy } from "@/components/localized-copy";
import { ToolIcon } from "@/components/tool/tool-icon";
import { Button } from "@/components/ui/button";
import { faqs } from "@/lib/faq";
import { siteConfig } from "@/lib/site";
import { toolHref, tools } from "@/lib/tools";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  url: siteConfig.url,
  description: siteConfig.description,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: tools.map((t) => t.heading),
};

const reasons = [
  {
    icon: ShieldCheck,
    title: "Nothing leaves your device",
    body: "There is no server behind TextKit. Your text is read, changed and saved by your own browser, so drafts, contracts and customer lists stay private.",
  },
  {
    icon: Cpu,
    title: "Built for big pastes",
    body: "The work happens in a background thread. A few megabytes of logs or a 200,000-line list will not freeze the page while you keep typing.",
  },
  {
    icon: Workflow,
    title: "Tools that pass the baton",
    body: "Send a result straight to another tool, or just switch tabs: your text follows you. Clean it, sort it, count it, without copy and paste in between.",
  },
  {
    icon: FileText,
    title: "Files in, files out",
    body: "Open a text file or drop it on the box, then copy the result or download it. No sign-up, no limits, no watermark, no ads.",
  },
];

const chain = [
  { slug: "text-cleaner", step: "Clean up", note: "Strip the HTML and fix the line breaks in a pasted email." },
  { slug: "text-extractor", step: "Extract", note: "Pull out every email address, once each." },
  { slug: "line-tools", step: "Sort", note: "Order them A to Z and join them with commas." },
] as const;

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="relative overflow-hidden border-b">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-brand" /> {tools.length} tools · free · no sign-up
            </p>
            <h1 className="mt-5 text-[3.25rem] leading-[0.98] tracking-tight sm:text-7xl">
              <LocalizedCopy text="Every little job you do to text" highlight="text" />
              <span className="caret" aria-hidden="true" />
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Count it, change its case, sort and deduplicate lines, find and replace, compare two versions, clean up the mess and pull out the
              emails. TextKit does it all in your browser, and your text never leaves your device.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-11 px-5 text-[15px]">
                <Link href="/tools/">
                  Browse all tools <ArrowRight className="rtl:rotate-180" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 text-[15px]">
                <Link href={toolHref("word-counter")}>Open the word counter</Link>
              </Button>
            </div>
          </div>
          <StartBox />
        </div>
      </section>

      <section id="tools" aria-labelledby="tools-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-sm font-medium text-brand">The kit</p>
            <h2 id="tools-heading" className="mt-2 text-4xl tracking-tight sm:text-5xl">
              Nine tools, one page each
            </h2>
          </div>
          <Link href="/tools/" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline">
            Search the tools <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        </div>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool, index) => (
            <li key={tool.slug} className="bg-card">
              <Link href={toolHref(tool.slug)} className="group flex h-full flex-col p-5 outline-none transition-colors hover:bg-brand-soft/40 focus-visible:bg-brand-soft/60">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" />
                </div>
                <div className="mt-4 flex items-center gap-2.5">
                  <ToolIcon slug={tool.slug} className="size-5 text-brand" />
                  <h3 className="font-heading text-2xl leading-none tracking-tight">{tool.heading}</h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{tool.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="features" aria-labelledby="why-heading" className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <p className="font-mono text-sm font-medium text-brand">Why TextKit</p>
          <h2 id="why-heading" className="mt-2 max-w-2xl text-4xl tracking-tight sm:text-5xl">
            Quick like a scratchpad, careful like an editor
          </h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {reasons.map((reason) => (
              <div key={reason.title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-card text-brand">
                  <reason.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-medium">{reason.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{reason.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="chain-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <p className="font-mono text-sm font-medium text-brand">Chaining</p>
        <h2 id="chain-heading" className="mt-2 max-w-2xl text-4xl tracking-tight sm:text-5xl">
          One result becomes the next input
        </h2>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          <LocalizedCopy
            text="Every result has a Send to button. A typical three-step job, such as building a mailing list out of a forwarded email thread, takes three clicks."
            highlight="Send to"
          />
        </p>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {chain.map((item, index) => (
            <li key={item.slug} className="relative rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-7 place-items-center rounded-full bg-brand font-mono text-xs font-semibold text-brand-foreground">{index + 1}</span>
                <ToolIcon slug={item.slug} className="size-4 text-brand" />
                <Link href={toolHref(item.slug)} className="font-medium underline-offset-4 hover:underline">
                  {item.step}
                </Link>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{item.note}</p>
              {index < chain.length - 1 ? (
                <ArrowRight className="absolute top-1/2 -end-3 z-10 hidden size-5 rtl:rotate-180 -translate-y-1/2 rounded-full border bg-background p-0.5 text-brand md:block" aria-hidden="true" />
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="faq-heading" className="border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="font-mono text-sm font-medium text-brand">Questions</p>
            <h2 id="faq-heading" className="mt-2 text-4xl tracking-tight sm:text-5xl">
              Good to know
            </h2>
            <p className="mt-4 text-muted-foreground">The short answers. The FAQ page has the rest.</p>
            <Button asChild variant="outline" className="mt-6">
              <Link href="/faq/">
                Read the FAQ <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
          <dl className="divide-y rounded-2xl border bg-card">
            {faqs.slice(0, 4).map((faq) => (
              <div key={faq.q} className="p-5">
                <dt className="font-medium">{faq.q}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
