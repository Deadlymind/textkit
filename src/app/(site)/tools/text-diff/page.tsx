import { Diff } from "@/components/tools/diff";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("text-diff");

export default function Page() {
  return (
    <ToolPage slug="text-diff">
      <Diff />
    </ToolPage>
  );
}
