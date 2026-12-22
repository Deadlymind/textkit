/** Remembers in a place that can be read at once whether there is a text to wait for. */
export const deskFlag = "textkit.desk";

declare global {
  interface Window {
    /** The boxes somebody went into before the page was awake, and what was typed there, if anything. */
    typedEarly?: Map<EventTarget, string | null>;
  }
}

// React sets the default value of every box when it wakes up, although it is there already, and that
// takes away the selection: somebody who had marked the sample would then paste in front of it.
const script = `
try {
  if (localStorage.getItem("${deskFlag}")) {
    const page = document.documentElement;
    page.dataset.desk = "waiting";
    setTimeout(() => delete page.dataset.desk, 2500);
  }
} catch {}
window.typedEarly = new Map();
addEventListener("input", ({ target }) => window.typedEarly?.set(target, target.value), true);
addEventListener("focusin", ({ target }) => {
  if (!window.typedEarly || target.tagName !== "TEXTAREA") return;
  if (!typedEarly.has(target)) typedEarly.set(target, null);
  Object.defineProperty(target, "defaultValue", { configurable: true, get() { return this.textContent; }, set() {} });
}, true);
`;

/**
 * The sheet can be seen and typed into a moment before React is awake, and when it wakes up it puts
 * the sample back. This types once more what somebody typed or pasted until then.
 */
export function retypeEarly(): void {
  const early = window.typedEarly;
  delete window.typedEarly;
  early?.forEach((value, box) => {
    Reflect.deleteProperty(box, "defaultValue");
    if (value === null || !(box instanceof HTMLTextAreaElement || (box instanceof HTMLInputElement && /^(text|search)$/.test(box.type)))) return;
    // React only listens when a value differs from the last one that went through its own hands.
    box.value = `${value}.`;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value")?.set?.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/**
 * Goes before the page. The pages come with a sample on them; when a visitor has a text of their own
 * here, everything marked with data-desk-part stays out of sight until that has been read. The desk
 * shows it again, and after two and a half seconds it shows in any case.
 */
export function DeskWait() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
