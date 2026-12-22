import { Transforms } from "@/components/tools/transforms";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("text-transform");

export default function Page() {
  return (
    <ToolPage slug="text-transform">
      <Transforms />
    </ToolPage>
  );
}
