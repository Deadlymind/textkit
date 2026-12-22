import { Counter } from "@/components/tools/counter";
import { toolMetadata } from "@/components/tools/tool-metadata";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata = toolMetadata("word-counter");

export default function Page() {
  return (
    <ToolPage slug="word-counter">
      <Counter />
    </ToolPage>
  );
}
