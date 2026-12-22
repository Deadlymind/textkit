import type { Metadata } from "next";
import { siteConfig, socialImage } from "@/lib/site";
import { getTool, toolHref, type ToolSlug } from "@/lib/tools";

export function toolMetadata(slug: ToolSlug): Metadata {
  const tool = getTool(slug);
  const path = toolHref(slug);
  const title = `${tool.title} · ${siteConfig.name}`;
  return {
    title: tool.title,
    description: tool.description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: siteConfig.name, title, description: tool.description, url: path, images: [socialImage] },
    twitter: { card: "summary_large_image", title, description: tool.description, images: [socialImage.url] },
  };
}
