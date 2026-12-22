export const faqs: { q: string; a: string }[] = [
  {
    q: "Is TextKit really free?",
    a: "Yes. Every tool is free to use with no account, no daily limit, no watermark and no ads. There are no paid tiers.",
  },
  {
    q: "Is my text uploaded to a server?",
    a: "No. TextKit has no backend. Your text is processed by JavaScript running in your own browser, in a background thread on your device. Nothing you type, paste or open is sent anywhere. Once a page has loaded you can go offline and it keeps working.",
  },
  {
    q: "How much text can it handle?",
    a: "A few megabytes is comfortable: the heavy work runs in a Web Worker, so the page stays responsive while a large text is processed. Files up to 25 MB can be opened, although your browser's text box becomes slow to edit well before that. Very long results are shown in part, and Copy and Download always give you all of it.",
  },
  {
    q: "How do I send a result to another tool?",
    a: "Every result has a “Send to” button that opens another tool with the result as its input. “Use as input” does the same without leaving the page, which is handy for applying two different fixes in a row. Your text also follows you when you simply switch tools from the tab bar.",
  },
  {
    q: "Why does the character count differ from other counters?",
    a: "TextKit counts characters the way you see them. An emoji such as a family or a flag, or a letter with a combining accent, is stored as several code points, and some counters report each one. TextKit counts each as one character. A Windows line break (CR+LF) also counts once.",
  },
  {
    q: "How are words, sentences and paragraphs counted?",
    a: "A word is a run of letters or digits; contractions (don't), hyphenated words (well-known) and numbers like 1,000 count as one. Chinese and Japanese characters each count as a word. A sentence ends with a full stop, question mark, exclamation mark or line break, and common abbreviations such as “Dr.” and “e.g.” do not end one. Every non-empty line is a paragraph.",
  },
  {
    q: "Which regular expression syntax does find and replace use?",
    a: "The JavaScript syntax built into your browser. Matching is global, ^ and $ match at every line, and Unicode classes such as \\p{L} are supported. In the replacement you can use $1 to $99, $<name> for named groups, $& for the whole match, and \\n or \\t for a line break or tab. A pattern that would run for more than 30 seconds is stopped.",
  },
  {
    q: "What do the diff colours mean?",
    a: "Red is text that exists only in the original; green is text that exists only in the changed version. In line mode a changed line appears as a red and green pair with the edited words marked more strongly. “Hide unchanged text” keeps three lines of context around each change.",
  },
  {
    q: "What does “fix hard-wrapped text” do?",
    a: "Text copied from emails, PDFs and terminals often has a line break at the end of every line. This option joins the lines inside each paragraph back together, while keeping blank lines between paragraphs, list items and indented blocks on their own lines.",
  },
  {
    q: "Can I use the random text generator for passwords?",
    a: "No. It is designed to be fast and repeatable for test data, not unpredictable. Use a dedicated password generator for anything secret.",
  },
  {
    q: "Which file types can I open?",
    a: "Any plain-text file: .txt, .md, .csv, .json, .log, .html, .xml, source code and similar. Drop the file on an input box or use “Open file”. Word documents, PDFs and other binary formats are not text files; copy their text and paste it instead.",
  },
  {
    q: "Does TextKit remember my text?",
    a: "Only in the tab you are using. The working text is kept in your browser's session storage so a reload or a switch between tools does not lose it, and it is cleared when you close the tab. Texts over 500,000 characters are held in memory only. Nothing is stored on a server.",
  },
  {
    q: "Does it work on phones and offline?",
    a: "Yes. The layout adapts to small screens and every control works with a keyboard or by touch. After a tool page has loaded, it does not need a connection.",
  },
];
