import { describe, expect, it } from "vitest";
import { countSentences, eachSentence, sentenceSpans } from "./sentences";

/** Texts with their number of sentences, counted by hand. */
const counted: [text: string, sentences: number][] = [
  ["He left at 5 p.m. and slept.", 1],
  ["“Really?” she asked.", 1],
  ["Wait... what? Yes!", 2],
  ["He lives in the U.S. and works.", 1],
  ["She has a Ph.D. in pie.", 1],
  ["Am 3. März kam er. Am 4. ging er.", 2],
  ["Der 1. FC Köln gewann.", 1],
  ["En EE. UU. desde 1990.", 1],
  ["Come at 10 a.m. of later. Bye.", 2],
  ["Washington, D.C. is hot. I left.", 2],
  ["「はい。」と言った。", 1],
  ["今日は晴れです。「本当？」はい！", 3],
  ["Dr. Smith paid $3.50 to J. K. Rowling, e.g. yesterday.", 1],
  ["One. Two! Three? Four…", 4],
  ["A heading\nA sentence follows. And another", 3],
  ["Das ist z.B. Obst bzw. Gemüse. Gut.", 2],
  ["Das ist z. B. Obst. Gut.", 2],
  ["Bring plates, forks etc. Then sit down.", 2],
  ["Bring plates, forks etc. and sit down.", 1],
  ["كيف حالك؟ أنا بخير. شكرا!", 3],
  ["یہ ایک جملہ ہے۔ یہ دوسرا ہے۔", 2],
  ["यह एक वाक्य है। यह दूसरा है॥", 2],
  ["hello there. how are you? fine", 3],
  ["Hey, I'm late. be there soon. ok?", 3],
  ["Plan B. We left.", 2],
  ["The U.S. Senate met. The U.S. He left.", 3],
  ["He scored 3. Then he left.", 2],
  ["Er zählte bis 3. Dann ging er.", 2],
  ["No. 5 is alive. No. It is not.", 3],
  ["The tower fell in 1999.[3] The city rebuilt it.[4][5] Nobody knew.", 3],
  ["Yahoo! is a company. It is big.", 2],
  ["Meet at 5 p.m. Tom left.", 2],
  ["Kosten max. fünf Euro. Das ist Max. Er kommt.", 3],
  ["1. First point\n2. Second point. It has two.", 3],
  ["Im 20. Jahrhundert war das anders. Heute nicht.", 2],
  ["This paragraph was broken by a program that\nthinks a line is over after some forty or so\nletters, whatever the sentence has to say about it.", 1],
  ["Wir haben uns den Ofen genau angesehen und die\nKatze hat dabei zugesehen, weil sie den ganzen\nTag nichts anderes zu tun hat als zusehen und\nschlafen. Danach gab es Kuchen.", 2],
  ["butter\nflour\nsugar", 3],
  ["Este parágrafo veio de um e-mail. Cada\nlinha foi cortada em uma largura fixa e as frases\njá não fluem como antes.", 2],
  ["نُسخت هذه الفقرة من رسالة إلكترونية، لذلك\nقُطع كل سطر عند طول ثابت ولم تعد الجمل\nتنساب كما كُتبت.", 1],
  ["«Правда?» — спросила она. «Нет!»", 2],
  ["Adressen mit www. am Anfang gehen auch. Gut.", 2],
  ["“No!” he said. “Yes.”", 2],
  ["Il dit : « Viens ! » et partit. Elle reste.", 2],
  ["¿Qué tal? ¡Bien! Vale.", 3],
  ["Mr. and Mrs. Jones came. They ate.", 2],
  ["He said “no.” Then he left.", 2],
  ["Visit example.com. It is good.", 2],
  ["Version 2.3 is out. Get it.", 2],
  ["It is 3.14. Really.", 2],
  ["Он родился в 1980 г. в Москве. Потом уехал.", 2],
  ["O godz. 5 rano wstał. Potem spał.", 2],
];

describe("sentences", () => {
  it.each(counted)("%s", (text, sentences) => {
    expect(countSentences(text)).toBe(sentences);
  });

  it("says where they are, without the gaps around them", () => {
    const text = "  He left at 5 p.m. and slept.  “Really?” she asked.\n";
    expect(sentenceSpans(text).map(({ from, to }) => text.slice(from, to))).toEqual(["He left at 5 p.m. and slept.", "“Really?” she asked."]);
  });

  it("lets the caller say that small letters mean nothing", () => {
    const starts: number[] = [];
    eachSentence("One came. two left at 5 p.m. and slept.", (from) => starts.push(from), true);
    expect(starts).toEqual([0, 10]);
  });

  it("stays quick with runs that never end", () => {
    const started = performance.now();
    countSentences(`${".".repeat(100_000)}x`);
    countSentences("a. b ".repeat(50_000));
    countSentences("line of words that goes on\n".repeat(30_000));
    expect(performance.now() - started).toBeLessThan(4000);
  });
});
