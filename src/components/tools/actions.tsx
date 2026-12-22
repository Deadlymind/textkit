"use client";

import { Copy, Download, ListPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { copyText, textBlob } from "@/components/desk/files";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { t } from "@/i18n";
import { save, SendMenu, useCommands } from "@/kit";
import { useKitText } from "@/kit/i18n";
import { toolHref, tools, type ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./actions.module.css";

/** What can be done with a result: the same buttons in the same place for every tool. */
export function Actions({ slug, output, file, crlf, about, onContinue }: {
  slug: ToolSlug;
  output: string;
  /** The name of the download, with its ending. */
  file: string;
  crlf?: boolean;
  /** What goes along to the next tool, when it is not simply the changed text. */
  about?: string;
  /** Take the result along before another tool opens. */
  onContinue: () => void;
}) {
  useLocale();
  const router = useRouter();
  const k = useKitText();
  const blob = () => textBlob(output, crlf);
  const download = () => save(blob(), file);
  const empty = output === "";
  useCommands([
    { id: "copy", title: t("Copy the result"), group: t("Result"), run: () => void copyText(output), when: !empty },
    { id: "download", title: t("Download the result"), group: t("Result"), keys: "mod+s", run: download, when: !empty },
  ]);
  const why = empty ? t("There is no result yet") : undefined;
  return (
    <>
      <Button kind="main" icon={Copy} disabled={empty} title={why} className={s.copy} onClick={() => void copyText(output)}>
        {t("Copy")}
      </Button>
      <Button icon={Download} disabled={empty} title={why} className={s.download} onClick={download}>
        {t("Download")}
      </Button>
      <Menu label={t("Continue with…")} icon={ListPlus} caret={false} disabled={empty} title={why} className={s.next}>
        {(close) => (
          <>
            <p>{about ?? t("The result goes along as the text of the next tool.")}</p>
            {tools
              .filter((tool) => tool.slug !== slug)
              .map((tool) => (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => {
                    close();
                    onContinue();
                    router.push(toolHref(tool.slug));
                  }}
                >
                  {t(tool.heading)}
                </button>
              ))}
          </>
        )}
      </Menu>
      {/* Where there is little room only the icon of this button shows. */}
      <span className={s.sendBox} title={why ?? k("Send to…")}>
        <SendMenu like={{ name: file, type: "text/plain" }} make={() => [new File([blob()], file, { type: "text/plain" })]} className={s.send} disabled={empty} />
      </span>
    </>
  );
}
