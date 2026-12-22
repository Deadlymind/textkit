import { Extractor } from "@/components/tools/extractor";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("text-extractor");

export default function Page() {
  return (
    <ToolPage slug="text-extractor">
      <Extractor />
    </ToolPage>
  );
}
