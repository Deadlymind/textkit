import { Readability } from "@/components/tools/readability";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("readability");

export default function Page() {
  return (
    <ToolPage slug="readability">
      <Readability />
    </ToolPage>
  );
}
