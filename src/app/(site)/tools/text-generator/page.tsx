import { GenerateTool } from "@/components/tool/generate-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("text-generator");

export default function Page() {
  return (
    <ToolPage slug="text-generator">
      <GenerateTool />
    </ToolPage>
  );
}
