import { FindReplace } from "@/components/tools/find-replace";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("find-replace");

export default function Page() {
  return (
    <ToolPage slug="find-replace">
      <FindReplace />
    </ToolPage>
  );
}
