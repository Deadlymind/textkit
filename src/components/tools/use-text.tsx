"use client";

import { ClipboardPaste, Eraser, FolderOpen, Shapes } from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { useDesk } from "@/components/desk/desk";
import { pasteText, pickByKey, readTextFile, sayOpened, textFiles } from "@/components/desk/files";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { toast, useCommands, useIntake } from "@/kit";
import { useLocale } from "@/use-locale";

/**
 * The ways a text gets on the sheet, for a whole page: paste, open, drop, share, clear, sample.
 * A page has one of these. `field` is the hidden file field and goes anywhere on it.
 */
export function useTextIntake(enabled = true): { strip: ReactNode; field: ReactNode; put: (text: string) => void } {
  const language = useLocale();
  const desk = useDesk();
  const { steps } = desk.state;
  const put = useCallback(
    (text: string, name?: string | null, mark?: boolean) => {
      desk.put(text, name, mark);
      if (!steps.length) return false;
      // The old steps belonged to the old text. Often they are exactly what the new one needs too.
      toast(t("The new text starts without steps."), { id: "steps", action: { label: t("Run the same steps on it"), onClick: () => desk.setSteps(steps, text) } });
      return true;
    },
    [desk, steps],
  );
  const paste = async () => {
    const text = await pasteText();
    if (text) put(text);
  };
  const { pick, field } = useIntake({
    accept: textFiles,
    enabled,
    dropText: t("Drop the text file here"),
    onFiles: async ([file]) => {
      const opened = await readTextFile(file, language);
      if (opened && !put(opened.text, opened.name, opened.mark)) sayOpened(opened);
    },
  });
  useCommands([
    { id: "open", title: t("Open a text file"), group: t("Text"), keys: "mod+o", run: () => pickByKey(pick), when: enabled },
    { id: "clear", title: t("Clear the sheet"), group: t("Text"), run: () => desk.put(""), when: enabled },
    { id: "sample", title: t("Load the sample"), group: t("Text"), run: desk.startOver, when: enabled },
  ]);
  return {
    field,
    put,
    strip: (
      <>
        <Button kind="quiet" icon={ClipboardPaste} onClick={() => void paste()}>
          {t("Paste")}
        </Button>
        <Button kind="quiet" icon={FolderOpen} onClick={pick}>
          {t("Open file")}
        </Button>
        <Button kind="quiet" icon={Shapes} onClick={desk.startOver}>
          {t("Sample")}
        </Button>
        <Button kind="quiet" icon={Eraser} onClick={() => desk.put("")}>
          {t("Clear")}
        </Button>
      </>
    ),
  };
}
