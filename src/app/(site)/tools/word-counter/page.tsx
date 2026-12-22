import { CounterTool } from "@/components/tool/counter-tool";
import { ToolPage, toolMetadata } from "@/components/tool/tool-page";

export const metadata = toolMetadata("word-counter");

export default function Page() {
  return (
    <ToolPage slug="word-counter">
      <CounterTool />
    </ToolPage>
  );
}
