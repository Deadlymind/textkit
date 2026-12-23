import type { Metadata, Viewport } from "next";
import { Epilogue } from "next/font/google";
import { DeskWait } from "@/components/desk/desk-wait";
import { ThemeProvider } from "@/components/shell/theme";
import { Kit } from "@/kit";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { siteConfig, socialImage } from "@/lib/site";
import { toolHref, tools } from "@/lib/tools";
import { LanguageRuntime } from "./language";
import "./globals.css";

const epilogue = Epilogue({ variable: "--font-epilogue", subsets: ["latin", "latin-ext", "vietnamese"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  applicationName: siteConfig.name,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    url: "/",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [socialImage.url],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e4ddff" },
    { media: "(prefers-color-scheme: dark)", color: "#17122e" },
  ],
};

const pages = [
  { href: "/", title: "Home" },
  ...tools.map((tool) => ({ href: toolHref(tool.slug), title: tool.heading })),
  { href: "/recipes/", title: "Recipes" },
  { href: "/tools/", title: "All tools" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={epilogue.variable}>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <DeskWait />
        <ThemeProvider>
          {children}
          <Kit app="textkit" pages={pages} />
        </ThemeProvider>
        <LanguageRuntime />
      </body>
    </html>
  );
}
