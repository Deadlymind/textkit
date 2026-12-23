import type { Metadata } from "next";
import { RecipeBook } from "@/components/recipes/book";
import { siteConfig, socialImage } from "@/lib/site";
import s from "./recipes.module.css";

const title = "Text Recipes: One Set of Steps for Many Files";
const description =
  "Keep the steps you take on one text as a recipe: clean up, sort, replace, extract, change case. Run it on a new text or on hundreds of files at once, get them back as a ZIP, and share the recipe as a link or a file.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/recipes/" },
  openGraph: { type: "website", siteName: siteConfig.name, title: `${title} · ${siteConfig.name}`, description, url: "/recipes/", images: [socialImage] },
};

export default function RecipesPage() {
  return (
    <div className={`${s.page} wrap`}>
      <header>
        <h1>Recipes</h1>
        <p>Steps worth keeping. Run them again on the next text, or on a whole folder of files at once.</p>
      </header>
      <RecipeBook />
    </div>
  );
}
