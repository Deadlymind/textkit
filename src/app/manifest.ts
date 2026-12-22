import type { MetadataRoute } from "next";
import { appManifest } from "@/kit/manifest";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return appManifest("textkit", {
    description: siteConfig.description,
    themeColor: "#e4ddff",
    backgroundColor: "#e4ddff",
    shortcuts: [
      { name: "Recipes", url: "/recipes/" },
      { name: "Word and character counter", url: "/tools/word-counter/" },
    ],
  });
}
