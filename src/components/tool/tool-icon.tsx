import { CaseSensitive, Eraser, FileDiff, Hash, ListOrdered, Repeat2, Replace, ScanSearch, WandSparkles, type LucideIcon } from "lucide-react";
import type { ToolSlug } from "@/lib/tools";

const icons: Record<ToolSlug, LucideIcon> = {
  "word-counter": Hash,
  "case-converter": CaseSensitive,
  "line-tools": ListOrdered,
  "find-replace": Replace,
  "text-diff": FileDiff,
  "text-cleaner": Eraser,
  "text-generator": WandSparkles,
  "text-extractor": ScanSearch,
  "text-transform": Repeat2,
};

export function ToolIcon({ slug, className }: { slug: ToolSlug; className?: string }) {
  const Icon = icons[slug];
  return <Icon aria-hidden="true" className={className} />;
}
