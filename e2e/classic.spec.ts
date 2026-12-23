// The classic design keeps its text for one tab, until that is closed. The new design shows it there, and stores it
// only when somebody works on it. Runs with both designs behind the real web server.
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { listen, open, press, stored } from "./both/steps";

const letter = "Dear oven,\nthe  pie is yours.";
const messy = (page: Page) => page.getByRole("textbox", { name: "Messy text" });
const over = (page: Page) => page.getByRole("button", { name: "Open that version" });
/** Long enough for either design to store what was typed. */
const kept = (page: Page) => page.waitForTimeout(1300);

/** Writes in the classic design and waits until it has the text. */
async function write(page: Page, text: string): Promise<void> {
  await open(page, "/tools/text-cleaner/", "classic");
  await messy(page).fill(text);
  await expect.poll(async () => (await stored(page))["session textkit:text"]).toBe(text);
}
/** What the new design shows in a tab that knows nothing of this one: only what is stored. */
async function elsewhere(context: BrowserContext): Promise<string> {
  const other = await context.newPage();
  await open(other, "/tools/text-cleaner/", "new");
  await other.waitForFunction(() => !("typedEarly" in window));
  await kept(other);
  const text = await messy(other).inputValue();
  await other.close();
  return text;
}

test("a text from the classic design is there in the new one, and is stored only once it is worked on", async ({ page, context }) => {
  const faults = listen(page);
  await write(page, letter);
  // Nothing was typed since the page was loaded, so the button changes the design in this very tab.
  await page.reload();
  await expect(messy(page)).toHaveValue(letter);
  await press(page, "classic");
  await expect(messy(page)).toHaveValue(letter);
  await expect(page.getByRole("textbox", { name: "Clean text" })).toHaveValue("Dear oven,\nthe pie is yours.");
  await kept(page);
  expect(await elsewhere(context)).toMatch(/newsletter/);
  // An option is no change of the text either.
  await page.getByRole("checkbox", { name: "Make double spaces single" }).uncheck();
  await kept(page);
  expect(await elsewhere(context)).toMatch(/newsletter/);
  await page.reload();
  await expect(messy(page)).toHaveValue(letter);
  await expect(page.getByRole("textbox", { name: "Clean text" })).toHaveValue(letter);

  // Worked on, it belongs to this design as well. The classic one still has its own, letter by letter.
  await messy(page).fill(`${letter} Enjoy.`);
  await kept(page);
  expect(await elsewhere(context)).toBe(`${letter} Enjoy.`);
  expect((await stored(page))["session textkit:text"]).toBe(letter);
  await page.reload();
  await expect(messy(page)).toHaveValue(`${letter} Enjoy.`);
  await kept(page);
  await expect(over(page)).toHaveCount(0);

  // Changed over there, it is offered here once more, and one step of undo leads back.
  await write(page, "Dear pie,");
  await open(page, "/tools/text-cleaner/", "new");
  await expect(messy(page)).toHaveValue(`${letter} Enjoy.`);
  await over(page).click();
  await expect(messy(page)).toHaveValue("Dear pie,");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(messy(page)).toHaveValue(`${letter} Enjoy.`);
  await open(page, "/tools/text-cleaner/", "classic");
  await expect(messy(page)).toHaveValue("Dear pie,");
  expect(faults).toEqual([]);
});

test("both texts of a comparison come along, and a sample does not", async ({ page }) => {
  const faults = listen(page);
  await open(page, "/tools/text-diff/", "classic");
  await page.getByRole("textbox", { name: "Original" }).fill("one\ntwo");
  await page.getByRole("textbox", { name: "Changed" }).fill("one\n2");
  await expect.poll(async () => (await stored(page))["session textkit:compare"]).toBe("one\n2");
  await open(page, "/tools/text-diff/", "new");
  await expect(page.getByRole("textbox", { name: "Original" })).toHaveValue("one\ntwo");
  await expect(page.getByRole("textbox", { name: "Changed" })).toHaveValue("one\n2");
  await expect(page.getByText("1 line added")).toBeVisible();

  await open(page, "/tools/text-cleaner/", "classic");
  await page.getByRole("button", { name: "Sample" }).click();
  await expect.poll(async () => Object.keys(await stored(page)).includes("session textkit:text:sample")).toBe(true);
  await open(page, "/tools/text-cleaner/", "new");
  await expect(page.getByText("a sample, paste your own over it")).toBeVisible();
  expect(faults).toEqual([]);
});

test("clearing what this browser keeps clears the text of the classic design too", async ({ page }) => {
  const faults = listen(page);
  await write(page, letter);
  await open(page, "/privacy/", "new");
  await expect(page.getByText("A text in the classic design", { exact: true })).toBeVisible();
  await expect(page.getByText("6 words, until this tab is closed")).toBeVisible();
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear saved work" }).click();
  await expect(page.getByText(/^Nothing\. Once you work on a text/)).toBeVisible();
  expect(Object.keys(await stored(page)).filter((name) => name.startsWith("session"))).toEqual([]);
  await open(page, "/tools/text-cleaner/", "new");
  await expect(page.getByText("a sample, paste your own over it")).toBeVisible();
  await open(page, "/tools/text-cleaner/", "classic");
  await expect(messy(page)).toHaveValue("");
  expect(faults).toEqual([]);
});
