import { TransformTool } from "@/components/tool/transform-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("text-transform");

export default function Page() {
  return (
    <ToolPage slug="text-transform">
      <TransformTool />
    </ToolPage>
  );
}
