"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import s from "./ui.module.css";

/**
 * A button with a sheet that opens beside it. The browser's own popover does the closing, by
 * Escape and by a click elsewhere; here it only gets its place, and the arrow keys.
 */
export function Menu({ label, name, icon: Icon, kind = "plain", className = "", panelClass = "", caret = true, disabled, title, children }: {
  label: ReactNode;
  /** Said instead of the label when that is not text, or is too short. */
  name?: string;
  icon?: LucideIcon;
  kind?: "main" | "plain" | "quiet" | "chip";
  className?: string;
  panelClass?: string;
  caret?: boolean;
  disabled?: boolean;
  title?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Below the button when there is room, above it when there is not, and never outside the window.
  const place = () => {
    const from = button.current?.getBoundingClientRect();
    const sheet = panel.current;
    if (!from || !sheet) return;
    sheet.style.maxHeight = "";
    const { offsetWidth: width, offsetHeight: height } = sheet;
    const above = from.top - 14;
    const below = window.innerHeight - from.bottom - 14;
    const down = below >= height || below >= above;
    const room = Math.max(160, down ? below : above);
    sheet.style.maxHeight = `${room}px`;
    sheet.style.top = `${down ? from.bottom + 6 : Math.max(8, from.top - 6 - Math.min(height, room))}px`;
    const start = document.documentElement.dir === "rtl" ? from.right - width : from.left;
    sheet.style.left = `${Math.min(Math.max(8, start), Math.max(8, window.innerWidth - width - 8))}px`;
  };
  const close = () => document.getElementById(id)?.hidePopover();
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by || !(event.target instanceof HTMLElement) || event.target.matches("input, select, textarea")) return;
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)")];
    const at = stops.indexOf(event.target);
    if (!stops.length) return;
    event.preventDefault();
    stops[(at + by + stops.length) % stops.length].focus();
  };
  return (
    <>
      <button ref={button} type="button" popoverTarget={id} disabled={disabled} aria-label={name} title={title} className={`${s.button} ${s[kind]} ${className}`}>
        {Icon ? <Icon size={18} strokeWidth={2} aria-hidden="true" /> : null}
        <span className={s.label}>{label}</span>
        {caret ? <ChevronDown size={16} strokeWidth={2.25} aria-hidden="true" className={s.caret} /> : null}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className={`${s.menu} ${panelClass}`}
        onKeyDown={press}
        onToggle={(event) => {
          if (event.newState !== "open") return;
          place();
          panel.current?.querySelector<HTMLElement>("a[href], button:not(:disabled), input")?.focus({ preventScroll: true });
        }}
      >
        {typeof children === "function" ? children(close) : children}
      </div>
    </>
  );
}
