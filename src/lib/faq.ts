export interface Question {
  q: string;
  a: string;
}

/** The questions people ask, by what they are about. */
export const faqGroups: { title: string; questions: Question[] }[] = [
  {
    title: "Your text and this device",
    questions: [
      {
        q: "Is my text uploaded to a server?",
        a: "No. TextKit has no backend. Your text is processed by JavaScript running in your own browser, on your device. Nothing you type, paste or open is sent anywhere. Once a page has loaded you can go offline and it keeps working.",
      },
      {
        q: "Does TextKit remember my text?",
        a: "Yes, but only here, in this browser. The text, its steps and the options you chose are kept in the browser's own storage, so a reload or a visit tomorrow finds them again. Recipes and favourites are kept there too. “Clear saved work” on the privacy page removes all of it.",
      },
      {
        q: "Is TextKit really free?",
        a: "Yes. Every tool is free to use with no account, no daily limit, no watermark and no ads. There are no paid tiers.",
      },
      {
        q: "Does it work on phones and offline?",
        a: "Yes. The layout adapts to small screens and every control works with a keyboard or by touch. After your first visit the whole app opens without a connection, and you can install it like any other app.",
      },
      {
        q: "How much text can it handle?",
        a: "Files up to 25 MB. The heavy work runs in the background, so the page stays responsive while a large text is processed. Above a million characters the sheet shows the beginning and cannot be typed into, but every tool still works on the whole text, and Copy and Download always give you all of it.",
      },
      {
        q: "Which file types can I open?",
        a: "Any plain-text file: .txt, .md, .csv, .json, .log, .html, .xml, source code and similar. Drop it anywhere on the page or use “Open file”. Files from older programs, written in a Windows encoding or in UTF-16, are recognised and converted. Word documents, PDFs and other binary formats are not text files; copy their text and paste it instead. What you download is in UTF-8, with the line breaks that the file came with.",
      },
    ],
  },
  {
    title: "Working with the tools",
    questions: [
      {
        q: "How do I send a result to another tool?",
        a: "“Continue with…” under every result opens another tool and takes the result along. The steps taken so far stand above the sheets as a chain. Each one can be opened again, changed, moved, switched off or taken out, and everything after it is worked out anew.",
      },
      {
        q: "What is a recipe?",
        a: "A chain of steps with a name. Choose “Save as recipe” above the sheets, and the same steps can be run on the next text, or on many files at once, which come back as a ZIP. To share a recipe, copy a link to it or save it as a small file. Both hold the steps, never your text.",
      },
      {
        q: "Which regular expression syntax does find and replace use?",
        a: "The JavaScript syntax built into your browser. Matching is global, ^ and $ match at every line, and Unicode classes such as \\p{L} are supported. In the replacement you can use $1 to $99, $<name> for named groups, $& for the whole match, and \\n or \\t for a line break or tab. A pattern that runs for more than eight seconds is stopped.",
      },
      {
        q: "What do the marks in a comparison mean?",
        a: "Struck out on red is text that exists only in the original. Highlighted is text that exists only in the changed version. When you compare by lines, only the words that differ are marked inside a line that was edited. When you compare by words or characters, the sign ↵ stands for a line break that was added or removed. “Hide unchanged text” keeps three lines of context around each change.",
      },
      {
        q: "What does “fix hard-wrapped text” do?",
        a: "Text copied from emails, PDFs and terminals often has a line break at the end of every line. This option joins two lines when a sentence goes on in the second one because the first had no room left. Blank lines, list items and indented blocks stay as they are, and so do short lines, such as those of an address or a poem.",
      },
      {
        q: "Why does it warn about a letter from another alphabet?",
        a: "Some letters look the same in several alphabets. A Cyrillic а in an otherwise Latin word cannot be seen, but searches miss the word, and a web address with such a letter leads somewhere else. Words that are written in one alphabet from start to end are never reported.",
      },
      {
        q: "Can I use the random text generator for passwords?",
        a: "No. It is designed to be fast and repeatable for test data, not unpredictable. Use a dedicated password generator for anything secret.",
      },
    ],
  },
  {
    title: "How it counts",
    questions: [
      {
        q: "Why does the character count differ from other counters?",
        a: "TextKit counts characters the way you see them. An emoji such as a family or a flag, or a letter with a combining accent, is stored as several code points, and some counters report each one. TextKit counts each as one character. A Windows line break (CR+LF) also counts once.",
      },
      {
        q: "How are words, sentences and paragraphs counted?",
        a: "A word is a run of letters or digits; contractions (don't), hyphenated words (well-known), numbers like 1,000 and web addresses count as one. Chinese and Japanese characters each count as a word. A sentence ends with a full stop, question mark, exclamation mark or line break. Common abbreviations such as “Dr.” and “e.g.” do not end one, and neither does a line that was cut at a fixed width. Every non-empty line is a paragraph.",
      },
      {
        q: "How far can I trust the readability score?",
        a: "As far as you would trust a ruler. LIX and reading ease measure how long sentences and words are, with formulas that were published decades ago and tested on real readers. They do not know whether a sentence makes sense. The bars are the more useful half: they show where to look.",
      },
    ],
  },
];

export const faqs: Question[] = faqGroups.flatMap((group) => group.questions);
