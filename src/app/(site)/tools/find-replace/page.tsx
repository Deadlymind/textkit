import { ReplaceTool } from "@/components/tool/replace-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("find-replace");

export default function Page() {
  return (
    <ToolPage slug="find-replace">
      <ReplaceTool />
    </ToolPage>
  );
}
