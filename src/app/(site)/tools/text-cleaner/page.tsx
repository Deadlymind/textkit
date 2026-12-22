import { Cleaner } from "@/components/tools/cleaner";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("text-cleaner");

export default function Page() {
  return (
    <ToolPage slug="text-cleaner">
      <Cleaner />
    </ToolPage>
  );
}
