import { ExtractTool } from "@/components/tool/extract-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("text-extractor");

export default function Page() {
  return (
    <ToolPage slug="text-extractor">
      <ExtractTool />
    </ToolPage>
  );
}
