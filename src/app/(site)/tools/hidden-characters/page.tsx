import { HiddenCharacters } from "@/components/tools/hidden-characters";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("hidden-characters");

export default function Page() {
  return (
    <ToolPage slug="hidden-characters">
      <HiddenCharacters />
    </ToolPage>
  );
}
