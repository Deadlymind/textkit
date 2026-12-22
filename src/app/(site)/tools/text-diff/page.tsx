import { DiffTool } from "@/components/tool/diff-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("text-diff");

export default function Page() {
  return (
    <ToolPage slug="text-diff">
      <DiffTool />
    </ToolPage>
  );
}
