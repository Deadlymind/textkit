import type { Metadata } from "next";
import { ToolIndex } from "@/components/tools/tool-index";

export const metadata: Metadata = {
  title: "All text tools",
  description:
    "Browse and search every TextKit tool: word counter, case converter, line sorter and deduplicator, find and replace, text diff, text cleaner, lorem ipsum and slug generators, extractors and transforms.",
  alternates: { canonical: "/tools/" },
};

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="font-mono text-sm font-medium text-brand">Tools</p>
      <h1 className="mt-2 text-5xl tracking-tight sm:text-6xl">Find the right tool</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        Search by what you want to do. Every tool opens in its own page, keeps your text when you switch, and works without sending anything to a server.
      </p>
      <div className="mt-8">
        <ToolIndex />
      </div>
    </div>
  );
}
