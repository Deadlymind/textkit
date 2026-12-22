import { CaseConverter } from "@/components/tools/case-converter";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("case-converter");

export default function Page() {
  return (
    <ToolPage slug="case-converter">
      <CaseConverter />
    </ToolPage>
  );
}
