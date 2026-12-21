"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { diagnostic, number } from "./presentation";
import { useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, Copy, CornerDownLeft, Download, FolderOpen, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toolHref, tools, type ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { copyText, downloadText, formatBytes, readClipboard, readTextFile, TEXT_FILE_ACCEPT } from "./io";
import { setWorkingText } from "./text-store";
import { ToolIcon } from "./tool-icon";

/** Above this many characters a result is shown in part; copy and download always give all of it. */
const DISPLAY_LIMIT = 300_000;
/** Above this size the input box shows a read-only preview: a browser text box is slow with megabytes of text. */
const EDIT_LIMIT = 1_000_000;

const labelClass = "me-auto font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase";

export function Panel({
  label,
  labelFor,
  actions,
  footer,
  children,
  className,
}: {
  label: ReactNode;
  labelFor?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-colors focus-within:border-ring",
        className,
      )}
    >
      <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-muted/40 px-3 py-1.5">
        {labelFor ? (
          <label htmlFor={labelFor} className={labelClass}>
            {label}
          </label>
        ) : (
          <h3 className={labelClass}>{label}</h3>
        )}
        {actions ? <div className="flex flex-wrap items-center gap-0.5">{actions}</div> : null}
      </div>
      {children}
      {footer ? <div className="border-t bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">{footer}</div> : null}
    </section>
  );
}

function ActionButton({
  icon,
  children,
  ...props
}: { icon: ReactNode; children: string } & Omit<React.ComponentProps<typeof Button>, "children">) {
  return (
    <Button type="button" variant="ghost" size="sm" aria-label={children} title={children} {...props}>
      {icon}
      <span className="hidden sm:inline">{children}</span>
    </Button>
  );
}

export function InputPanel({
  label = "Your text",
  value,
  onChange,
  placeholder = "Type or paste text here, or drop a text file…",
  sample,
  className,
  editorClassName,
}: {
  label?: string;
  value: string;
  onChange: (value: string, isSample?: boolean) => void;
  placeholder?: string;
  /** Example text loaded by the Sample button. */
  sample?: string;
  className?: string;
  editorClassName?: string;
}) {
  const id = useId();
  useLocale();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const large = value.length > EDIT_LIMIT;

  const open = async (file: File | undefined) => {
    if (!file) return;
    const text = await readTextFile(file);
    if (text === null) return;
    onChange(text);
    toast.success(t("Opened {file} ({size})", { file: file.name, size: formatBytes(file.size) }));
  };

  return (
    <Panel
      label={label}
      labelFor={id}
      className={cn(dragging && "border-brand ring-2 ring-brand/30", className)}
      actions={
        <>
          <ActionButton
            icon={<ClipboardPaste />}
            onClick={async () => {
              const text = await readClipboard();
              if (text !== null) onChange(text);
            }}
          >
            Paste
          </ActionButton>
          <ActionButton icon={<FolderOpen />} onClick={() => fileRef.current?.click()}>
            Open file
          </ActionButton>
          {sample ? (
            <ActionButton icon={<Sparkles />} onClick={() => onChange(sample, true)}>
              Sample
            </ActionButton>
          ) : null}
          <ActionButton icon={<X />} disabled={value.length === 0} onClick={() => onChange("")}>
            Clear
          </ActionButton>
          <input
            ref={fileRef}
            type="file"
            accept={TEXT_FILE_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              void open(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </>
      }
    >
      {large ? (
        <p translate="no" className="border-b bg-muted/50 px-3 py-2 text-xs text-muted-foreground" role="status">
          {t("Large text: {total} characters. The box shows the first {limit} and editing is off to keep the page fast. The whole text is still processed. Clear it, paste or open a file to replace it.", { total: number(value.length), limit: number(DISPLAY_LIMIT) })}
        </p>
      ) : null}
      <textarea
        dir="auto"
        id={id}
        value={large ? value.slice(0, DISPLAY_LIMIT) : value}
        readOnly={large}
        placeholder={placeholder}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(event) => onChange(event.target.value)}
        onPaste={(event) => {
          // The preview cannot be edited, so a paste replaces the whole text.
          if (!large) return;
          event.preventDefault();
          const pasted = event.clipboardData.getData("text");
          if (pasted) onChange(pasted);
        }}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) {
            event.preventDefault();
            void open(file);
          }
        }}
        className={cn(
          "editor block min-h-72 w-full flex-1 resize-y bg-transparent p-3 outline-none placeholder:text-muted-foreground/70",
          editorClassName,
        )}
      />
    </Panel>
  );
}

/** Menu that hands a text to another tool and goes there. */
export function SendMenu({
  getText,
  current,
  disabled,
  label = "Send to",
}: {
  getText: () => string;
  current: ToolSlug;
  disabled?: boolean;
  label?: string;
}) {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label={`${label} another tool`} title={`${label} another tool`}>
          <Send />
          <span className="hidden sm:inline">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Continue in another tool</DropdownMenuLabel>
        {tools
          .filter((tool) => tool.slug !== current)
          .map((tool) => (
            <DropdownMenuItem
              key={tool.slug}
              onSelect={() => {
                setWorkingText(getText());
                toast.success(t(`Sent to ${tool.heading}`));
                router.push(toolHref(tool.slug));
              }}
            >
              <ToolIcon slug={tool.slug} /> {tool.heading}
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Copy, download and send buttons for a result that is produced on demand. */
export function ResultActions({
  getText,
  filename,
  current,
  disabled,
  children,
}: {
  getText: () => string;
  filename: string;
  current: ToolSlug;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <ActionButton icon={<Copy />} disabled={disabled} onClick={() => void copyText(getText())}>
        Copy
      </ActionButton>
      <ActionButton icon={<Download />} disabled={disabled} onClick={() => downloadText(filename, getText())}>
        Download
      </ActionButton>
      {children}
      <SendMenu getText={getText} current={current} disabled={disabled} />
    </>
  );
}

export function Working({ pending }: { pending: boolean }) {
  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-opacity",
        pending ? "opacity-100 delay-300 duration-200" : "opacity-0 duration-0",
      )}
    >
      <span className="size-1.5 animate-pulse rounded-full bg-brand" />
      {pending ? "Working…" : ""}
    </span>
  );
}

export function OutputPanel({
  label = "Result",
  value,
  pending = false,
  error,
  filename,
  current,
  summary,
  placeholder = "The result appears here.",
  canReuse = true,
  className,
  editorClassName,
}: {
  label?: string;
  value: string;
  pending?: boolean;
  error?: string;
  /** Name suggested for the downloaded file. */
  filename: string;
  current: ToolSlug;
  /** Short line under the result describing what happened. */
  summary?: ReactNode;
  placeholder?: string;
  /** Offer "Use as input", which replaces the working text with this result. */
  canReuse?: boolean;
  className?: string;
  editorClassName?: string;
}) {
  const id = useId();
  useLocale();
  const empty = value.length === 0;
  const clipped = value.length > DISPLAY_LIMIT;
  return (
    <Panel
      label={
        <span className="inline-flex items-center gap-3">
          {label}
          <Working pending={pending} />
        </span>
      }
      labelFor={id}
      className={className}
      actions={
        <ResultActions getText={() => value} filename={filename} current={current} disabled={empty}>
          {canReuse ? (
            <ActionButton
              icon={<CornerDownLeft />}
              disabled={empty}
              onClick={() => {
                setWorkingText(value);
                toast.success("Result moved to the input");
              }}
            >
              Use as input
            </ActionButton>
          ) : null}
        </ResultActions>
      }
      footer={
        error ? (
          <span translate="no" className="text-destructive">{diagnostic(error)}</span>
        ) : clipped ? (
          <span translate="no">
            {t("Showing the first {limit} of {total} characters. Copy and download include everything.", { limit: number(DISPLAY_LIMIT), total: number(value.length) })}
            {summary ? <> · {summary}</> : null}
          </span>
        ) : (
          (summary ? <span translate="no">{summary}</span> : null)
        )
      }
    >
      <textarea
        dir="auto"
        id={id}
        readOnly
        value={clipped ? value.slice(0, DISPLAY_LIMIT) : value}
        placeholder={placeholder}
        spellCheck={false}
        aria-busy={pending}
        className={cn(
          "editor block min-h-72 w-full flex-1 resize-y bg-brand-soft/25 p-3 outline-none placeholder:text-muted-foreground/70 dark:bg-brand-soft/10",
          editorClassName,
        )}
      />
    </Panel>
  );
}

export { ActionButton };
