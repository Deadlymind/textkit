import { LineTools } from "@/components/tools/line-tools";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("line-tools");

export default function Page() {
  return (
    <ToolPage slug="line-tools">
      <LineTools />
    </ToolPage>
  );
}
