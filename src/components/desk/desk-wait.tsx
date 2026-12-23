/** Remembers in a place that can be read at once whether there is a text to wait for. */
export const deskFlag = "textkit.desk";

const script = `try{if(localStorage.getItem("${deskFlag}")){const page=document.documentElement;page.dataset.desk="waiting";setTimeout(()=>delete page.dataset.desk,2500)}}catch{}`;

/**
 * Goes before the page. The pages come with a sample on them; when a visitor has a text of their own
 * here, everything marked with data-desk-part stays out of sight until that has been read. The desk
 * shows it again, and after two and a half seconds it shows in any case.
 */
export function DeskWait() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
