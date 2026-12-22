import type { Metadata } from "next";
import { faqGroups, faqs } from "@/lib/faq";
import { siteConfig, socialImage } from "@/lib/site";
import s from "./faq.module.css";

const title = "FAQ";
const description =
  "Answers about TextKit, the free in-browser text tools: privacy, how characters and words are counted, recipes, regex syntax, comparisons, file types and size limits.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/faq/" },
  openGraph: { type: "website", siteName: siteConfig.name, title: `${title} · ${siteConfig.name}`, description, url: "/faq/", images: [socialImage] },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

export default function FaqPage() {
  return (
    <div className={`${s.page} wrap`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <h1>Questions about TextKit</h1>
      {faqGroups.map((group, index) => (
        <section key={group.title} aria-labelledby={`group-${index}`}>
          <h2 id={`group-${index}`}>{group.title}</h2>
          <div>
            {group.questions.map(({ q, a }, at) => (
              <details key={q} open={index === 0 && at === 0}>
                <summary>
                  <span>{q}</span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
