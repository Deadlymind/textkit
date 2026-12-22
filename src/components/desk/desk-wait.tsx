/** Remembers in a place that can be read at once whether there is a text to wait for. */
export const deskFlag = "textkit.desk";

declare global {
  interface Window {
    /** What was typed into which box before the page was awake. */
    typedEarly?: Map<EventTarget, string>;
  }
}

const script = `try{if(localStorage.getItem("${deskFlag}")){var d=document.documentElement;d.dataset.desk="waiting";setTimeout(function(){delete d.dataset.desk},2500)}}catch(e){}window.typedEarly=new Map;addEventListener("input",function(e){window.typedEarly&&typedEarly.set(e.target,e.target.value)},true)`;

/**
 * The sheet can be seen and typed into a moment before React is awake, and when it wakes up it puts
 * the sample back. This types once more what somebody typed or pasted until then.
 */
export function retypeEarly(): void {
  const early = window.typedEarly;
  delete window.typedEarly;
  early?.forEach((value, box) => {
    if (!(box instanceof HTMLTextAreaElement || (box instanceof HTMLInputElement && /^(text|search)$/.test(box.type)))) return;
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
