import { LinesTool } from "@/components/tool/lines-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("line-tools");

export default function Page() {
  return (
    <ToolPage slug="line-tools">
      <LinesTool />
    </ToolPage>
  );
}
