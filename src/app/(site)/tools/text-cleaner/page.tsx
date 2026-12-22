import { CleanTool } from "@/components/tool/clean-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("text-cleaner");

export default function Page() {
  return (
    <ToolPage slug="text-cleaner">
      <CleanTool />
    </ToolPage>
  );
}
