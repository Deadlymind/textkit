export const siteConfig = {
  name: "TextKit",
  tagline: "Free online text tools that run in your browser",
  description:
    "Count words and characters, convert case, sort and deduplicate lines, find and replace with regex, compare two texts, clean up messy text, generate lorem ipsum and slugs, and extract emails and links. Free, private and processed entirely in your browser.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  keywords: [
    "text tools",
    "word counter",
    "character counter",
    "case converter",
    "remove duplicate lines",
    "sort lines online",
    "find and replace online",
    "text diff",
    "compare two texts",
    "lorem ipsum generator",
    "slug generator",
    "extract emails from text",
    "remove line breaks",
  ],
};

export const navLinks = [
  { href: "/tools/", label: "All tools" },
  { href: "/faq/", label: "FAQ" },
  { href: "/privacy/", label: "Privacy" },
];
