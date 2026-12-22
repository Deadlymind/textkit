import { Generators } from "@/components/tools/generators";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("text-generator");

export default function Page() {
  return (
    <ToolPage slug="text-generator">
      <Generators />
    </ToolPage>
  );
}
