import { readFile } from "node:fs/promises";
import { type Download, expect, type Locator, type Page, test } from "@playwright/test";
import { nameOf, overflow, routes, settle, shoot, type Size, sizes, watch } from "./site";

const toolSlugs = ["text-cleaner", "word-counter", "case-converter", "line-tools", "find-replace", "text-diff", "text-extractor", "hidden-characters", "readability", "text-transform", "text-generator"];

const contents = async (download: Download) => readFile(await download.path(), "utf8");
/** Presses a button and gives back the file that it saves. */
async function saved(page: Page, act: () => Promise<unknown>): Promise<{ name: string; text: string; bytes: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent("download"), act()]);
  const bytes = await readFile(await download.path());
  return { name: download.suggestedFilename(), text: await contents(download), bytes };
}
const file = (name: string, text: string | Buffer, mimeType = "text/plain") => ({ name, mimeType, buffer: Buffer.from(text) });
/** Opens a file with one of the buttons that say so. */
async function choose(page: Page, button: Locator, ...files: ReturnType<typeof file>[]): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await button.click();
  await (await chooser).setFiles(files);
}
const copied = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** Files of a ZIP that stores them without packing, as this app writes it. */
function unzip(bytes: Buffer): Record<string, string> {
  const files: Record<string, string> = {};
  for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50; ) {
    const size = bytes.readUInt32LE(at + 18);
    const name = bytes.readUInt16LE(at + 26);
    const start = at + 30 + name + bytes.readUInt16LE(at + 28);
    files[bytes.subarray(at + 30, at + 30 + name).toString("utf8")] = bytes.subarray(start, start + size).toString("utf8");
    at = start + size;
  }
  return files;
}

const sheet = (page: Page, name = "Your text") => page.getByRole("textbox", { name, exact: true });
const chain = (page: Page) => page.getByRole("list", { name: "Steps" });
/** The steps that are part of the chain, without the one that is being tried out. */
const chips = (page: Page) => chain(page).getByRole("button", { name: /^Step \d/ });
/** Opens a page and waits until it listens. */
async function open(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await page.waitForFunction(() => !("typedEarly" in window));
}
/** Puts a text in the place of another one the way people do it. `fill` would type a long text line by line. */
async function paste(field: Locator, text: string): Promise<void> {
  await field.page().evaluate((words) => navigator.clipboard.writeText(words), text);
  await field.focus();
  await field.page().keyboard.press("Control+a");
  await field.page().keyboard.press("Control+v");
}
/** How long the page has its hands full with something. Also written down in the results. */
async function timed(page: Page, what: string, work: () => Promise<unknown>): Promise<number> {
  const from = Date.now();
  await work();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  const took = Date.now() - from;
  test.info().annotations.push({ type: "took", description: `${what}: ${took} ms` });
  return took;
}
/** Long enough for the draft to be written. */
const kept = (page: Page) => page.waitForTimeout(1100);

for (const size of ["desktop", "phone"] as const) {
  test.describe(size, () => {
    test.use({ viewport: sizes[size] });

    test("the sheet says what the text needs, fixes it, and takes everything back", async ({ page }) => {
      const problems = watch(page);
      await open(page, "/");
      const notes = page.locator("[data-note]");
      const text = sheet(page);
      await expect(notes).toHaveCount(7);
      const messy = await text.inputValue();
      expect(messy.match(/ {2}/g)).toHaveLength(12);

      await page.getByRole("button", { name: "Make them single" }).click();
      await expect(notes).toHaveCount(6);
      const single = await text.inputValue();
      expect(single).not.toContain("  ");
      expect(single.replaceAll(" ", "")).toBe(messy.replaceAll(" ", ""));

      await page.getByRole("button", { name: "Fix everything" }).click();
      await expect(page.getByRole("heading", { name: "Nothing left to fix." })).toBeVisible();
      await expect(notes).toHaveCount(1);
      const clean = await text.inputValue();
      expect(clean).not.toMatch(/[\u200b\u0456"]| {2}|the the/);
      // One kind of quotes, and it is the one there was more of.
      expect(clean).toContain("“proper”");
      expect(clean).toContain("“heard a noise”");
      expect(clean.match(/butter/g)).toHaveLength(1);
      expect(clean).toContain("tom@pieclub.example");
      // Whoever has fixed a text wants to have it.
      await page.getByRole("button", { name: "Copy the text" }).click();
      await expect.poll(() => copied(page)).toBe(clean);
      await settle(page, 600);
      await shoot(page, `app-home-fixed-${size}`);

      await page.keyboard.press("Control+z");
      await expect(notes).toHaveCount(6);
      await expect(text).toHaveValue(single);
      await page.keyboard.press("Control+z");
      await expect(notes).toHaveCount(7);
      await expect(text).toHaveValue(messy);
      await page.keyboard.press("Control+Shift+z");
      await page.keyboard.press("Control+y");
      await expect(text).toHaveValue(clean);

      const { name, text: out } = await saved(page, () => page.keyboard.press("Control+s"));
      expect(name).toBe("textkit-clean.txt");
      expect(out).toBe(clean);
      expect(problems).toEqual([]);
    });

    test("an edited sample is changed, exported and still there after a reload", async ({ page }) => {
      const problems = watch(page);
      await open(page, "/tools/line-tools/");
      const text = sheet(page, "Your lines");
      await text.fill("pear\napple\npear\n\nfig");
      if (size === "phone") await page.getByRole("button", { name: "Result", exact: true }).click();
      const result = page.getByRole("textbox", { name: "Result" });
      await expect(result).toHaveValue("apple\nfig\npear");
      if (size === "phone") {
        await page.getByRole("button", { name: "Options", exact: true }).click();
        // The result moves up, so that it can be watched above the options.
        await expect(result).toBeInViewport();
        await expect.poll(async () => (await result.boundingBox())?.y ?? 999).toBeLessThan(150);
      }
      await page.getByRole("combobox", { name: "Sort" }).selectOption({ label: "Z → A" });
      await expect(result).toHaveValue("pear\nfig\napple");
      await settle(page);
      await shoot(page, `app-lines-options-${size}`);
      if (size === "phone") {
        await page.keyboard.press("Escape");
        await expect(page.getByRole("button", { name: "Options", exact: true })).toHaveAttribute("aria-expanded", "false");
      }

      const undo = page.getByRole("button", { name: "Undo", exact: true });
      const redo = page.getByRole("button", { name: "Redo", exact: true });
      await undo.click();
      await expect(result).toHaveValue("apple\nfig\npear");
      await redo.click();
      await expect(result).toHaveValue("pear\nfig\napple");

      const { name, text: out } = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
      expect(name).toBe("textkit-lines.txt");
      expect(out).toBe("pear\nfig\napple");

      await kept(page);
      await page.reload();
      await expect(text).toHaveValue("pear\napple\npear\n\nfig");
      if (size === "phone") await page.getByRole("button", { name: "Result", exact: true }).click();
      await expect(result).toHaveValue("pear\nfig\napple");
      expect(problems).toEqual([]);
    });
  });
}

for (const early of ["typed", "marked"]) {
  test(`what is ${early} before the page is awake counts`, async ({ page }) => {
    let wake = () => {};
    const awake = new Promise<void>((resolve) => {
      wake = resolve;
    });
    await page.route(/\.js(\?|$)/, async (route) => {
      await awake;
      await route.continue();
    });
    await page.goto("/tools/line-tools/", { waitUntil: "commit" });
    const text = sheet(page, "Your lines");
    if (early === "typed") await text.fill("pear\napple");
    else await text.selectText();
    wake();
    await page.waitForFunction(() => !("typedEarly" in window));
    // Marked before, pasted after: it takes the place of the sample.
    if (early === "marked") await page.keyboard.insertText("pear\napple");
    await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("apple\npear");
    await expect(text).toHaveValue("pear\napple");
  });
}

test("the result stays in sight while the last options are changed", async ({ page }) => {
  await open(page, "/tools/line-tools/");
  await sheet(page, "Your lines").fill("pear\napple\npear\n\nfig");
  const result = page.getByRole("textbox", { name: "Result" });
  await expect(result).toHaveValue("apple\nfig\npear");
  await page.getByRole("checkbox", { name: "Join into one line" }).check();
  await expect(result).toHaveValue("apple, fig, pear");
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  expect((await result.boundingBox())?.y).toBeGreaterThanOrEqual(0);
  await settle(page);
  await shoot(page, "app-lines-last-option");
});

test("the whole front page works from the keyboard", async ({ page }) => {
  await open(page, "/");
  const notes = page.locator("[data-note]");
  await expect(notes).toHaveCount(7);
  // Tab to the first note: its title shows the place in the text, its button settles it.
  const first = notes.first().getByRole("button").first();
  for (let i = 0; i < 40 && !(await first.evaluate((button) => button === document.activeElement)); i += 1) await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeFocused();
  expect(await sheet(page).evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd))).toBe("\u200b");
  await page.keyboard.press("Tab");
  while (!(await notes.first().getByRole("button").nth(1).evaluate((button) => button === document.activeElement))) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(notes).toHaveCount(6);
  // The next note is one key away, and there is a key for all of them.
  await expect(notes.first().getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Control+Enter");
  await expect(notes).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Nothing left to fix." })).toBeVisible();
  // The steps that were taken can be taken out with Delete.
  // The first one took care of the hidden character and of the look-alike letter, so both notes are back.
  await chips(page).first().focus();
  // Nobody has to know that key by heart.
  await page.keyboard.press("Shift+?");
  const keys = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(keys).toContainText("Undo");
  await expect(keys).toContainText("Take out the step you are on");
  await expect(keys).toContainText("Move the step you are on");
  await settle(page, 400);
  await shoot(page, "app-shortcuts");
  await page.keyboard.press("Escape");
  await expect(chips(page).first()).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(notes).toHaveCount(3);
});

test("a chain grows from tool to tool, and every step in it can be changed", async ({ page }) => {
  const problems = watch(page);
  await open(page, "/");
  await page.getByRole("button", { name: "Fix everything" }).click();
  await page.getByRole("link", { name: "Open in the text cleaner" }).click();
  await expect(page).toHaveURL(/\/tools\/text-cleaner\/$/);
  await expect(chips(page)).toHaveCount(3);
  await expect(sheet(page, "Messy text")).toHaveValue(/tom@pieclub\.example/);

  // On to capitals; the cleaner has nothing left to do, but the step is live and goes along.
  await page.getByRole("button", { name: "Continue with…" }).click();
  await settle(page);
  await shoot(page, "app-continue-menu");
  await page.getByRole("button", { name: "Case converter" }).click();
  await expect(page).toHaveURL(/\/tools\/case-converter\/$/);
  await page.getByRole("radio", { name: /^UPPER CASE/ }).check();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue(/THE LEMON TART WON THE VOTE/);
  await page.keyboard.press("Control+Enter");
  const steps = await chips(page).count();
  expect(steps).toBeGreaterThanOrEqual(4);
  await settle(page);
  await shoot(page, "app-chain");

  // Switch the lines step off: the doubled lines are back, in capitals.
  const lines = chips(page).filter({ hasText: "Lines" });
  await lines.click();
  await page.getByRole("button", { name: "Switch it off" }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue(/BUTTER\nFLOUR\nBUTTER/);
  await shoot(page, "app-chain-menu");
  await page.getByRole("button", { name: "Take it out" }).click();
  await expect(chips(page)).toHaveCount(steps - 1);
  await page.keyboard.press("Control+z");
  await expect(chips(page)).toHaveCount(steps);

  // Opening a step from the chain goes to the tool it was made with.
  await chips(page).first().click();
  await page.getByRole("button", { name: "Change its options" }).click();
  await expect(page).toHaveURL(/\/tools\/hidden-characters\/$/);
  await expect(page.getByRole("button", { name: "Done with this step" })).toBeVisible();
  await settle(page);
  await shoot(page, "app-step-open");
  expect(problems).toEqual([]);
});

test("a recipe is saved, run on many files, shared, deleted and brought back", async ({ page }) => {
  const problems = watch(page);
  await open(page, "/tools/line-tools/");
  await sheet(page, "Your lines").fill("b\na\nb");
  await page.getByRole("button", { name: "Save as recipe" }).click();
  // The dialog starts in the field, with the suggested name selected: just type.
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Name" })).toBeFocused();
  await page.keyboard.type("Guest list");
  await shoot(page, "app-save-recipe");
  await page.getByRole("button", { name: "Save the recipe" }).click();
  await page.getByRole("button", { name: "Open recipes" }).click();
  await expect(page).toHaveURL(/\/recipes\/#/);
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Guest list");
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("a\nb");

  await page.getByRole("button", { name: "On many files" }).click();
  await settle(page);
  await shoot(page, "app-recipe-samples");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await chooser).setFiles([file("one.txt", "z\r\ny\r\nz\r\n"), file("two.txt", "Öl\nArt\nöl"), file("two.txt", "same name")]);
  await expect(page.getByText("3 files")).toBeVisible();
  const all = page.getByRole("button", { name: "Save all as a ZIP" });
  await expect(all).toBeEnabled();
  await shoot(page, "app-recipe-files");
  const zip = await saved(page, () => all.click());
  expect(zip.name).toBe("Guest list.zip");
  // Windows line breaks come back, also the last one, and two files of one name both arrive.
  expect(unzip(zip.bytes)).toEqual({ "one.txt": "y\r\nz\r\n", "two.txt": "Art\nÖl", "two (2).txt": "same name" });

  const shared = await saved(page, () => page.getByRole("button", { name: "Share as a file" }).click());
  expect(shared.name).toBe("Guest list.textkit.json");
  expect(JSON.parse(shared.text)).toMatchObject({ format: "textkit-recipe", name: "Guest list", steps: [{ tool: "lines" }] });

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: "Guest list" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Guest list");

  // The same file comes in again beside the first one; something else is turned away with a reason.
  await page.locator('input[type="file"][accept*="json"]').last().setInputFiles(file(shared.name, shared.bytes, "application/json"));
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Guest list 2");
  await page.locator('input[type="file"][accept*="json"]').last().setInputFiles(file("shopping.json", '{"butter": 3}', "application/json"));
  await expect(page.getByText("shopping.json could not be added.")).toBeVisible();

  await kept(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "Guest list 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Guest list", exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test("a file comes back with its name, its line breaks and its mark", async ({ page }) => {
  const problems = watch(page);
  await open(page, "/tools/text-cleaner/");
  const result = page.getByRole("textbox", { name: "Clean text" });
  await choose(page, page.getByRole("button", { name: "Open file" }), file("letter.txt", "\ufeffDear  oven,\r\n\r\n\tyours \r\nMira"));
  await expect(result).toHaveValue("Dear oven,\n\n\tyours\nMira");
  const cleaned = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(cleaned.name).toBe("letter-clean.txt");
  expect(cleaned.text).toBe("\ufeffDear oven,\r\n\r\n\tyours\r\nMira");

  // On to the next tool, through a reload, and it is still the same file.
  await page.getByRole("button", { name: "Continue with…" }).click();
  await page.getByRole("button", { name: "Case converter" }).click();
  await page.getByRole("radio", { name: /^UPPER CASE/ }).check();
  await kept(page);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("DEAR OVEN,\n\n\tYOURS\nMIRA");
  const upper = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(upper.name).toBe("letter-upper-case.txt");
  expect(upper.text).toBe("\ufeffDEAR OVEN,\r\n\r\n\tYOURS\r\nMIRA");

  // A text that was pasted has plain line breaks and no name, also when a file lay there before.
  await page.evaluate(() => navigator.clipboard.writeText("one\ntwo"));
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("ONE\nTWO");
  const pasted = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(pasted.name).toBe("textkit-upper-case.txt");
  expect(pasted.text).toBe("ONE\nTWO");

  // Many files at once keep all of it too, each its own.
  await open(page, "/recipes/#ready-list");
  await page.getByRole("button", { name: "On many files" }).click();
  await choose(page, page.getByRole("button", { name: "Choose files" }), file("old.txt", "\ufeffpear\r\nfig\r\npear\r\n"), file("new.md", "pear\nfig\n"));
  const all = page.getByRole("button", { name: "Save all as a ZIP" });
  await expect(page.getByText("2 files")).toBeVisible();
  await expect(all).toBeEnabled();
  expect(unzip((await saved(page, () => all.click())).bytes)).toEqual({ "old.txt": "\ufefffig\r\npear\r\n", "new.md": "fig\npear\n" });
  expect(problems).toEqual([]);
});

test("a recipe goes along in a link, and does the same for whoever opens it", async ({ page, browser }) => {
  const problems = watch(page);
  const messy = "pear  tree\r\nFig\n pear tree \n\nfig";
  // Three tools, one after the other.
  await open(page, "/tools/text-cleaner/");
  await sheet(page, "Messy text").fill(messy.replace("\r", ""));
  await page.getByRole("button", { name: "Continue with…" }).click();
  await page.getByRole("button", { name: "Line tools" }).click();
  await expect(page).toHaveURL(/line-tools/);
  await page.getByRole("button", { name: "Continue with…" }).click();
  await page.getByRole("button", { name: "Case converter" }).click();
  await page.getByRole("radio", { name: /^UPPER CASE/ }).check();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("FIG\nPEAR TREE");
  await page.getByRole("button", { name: "Save as recipe" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Name" })).toBeFocused();
  await page.keyboard.type("Fruit & more");
  await page.getByRole("button", { name: "Save the recipe" }).click();
  await page.getByRole("button", { name: "Open recipes" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Fruit & more");
  await page.getByRole("button", { name: "Copy a link to it" }).click();
  await expect(page.getByText("Link copied. The recipe is in the link itself.")).toBeVisible();
  const link = await copied(page);
  // The recipe stands behind the #, so it never reaches the server. The link leads to this design.
  expect(link).toMatch(/\/recipes\/\?look=new#r=[\w-]+$/);

  // Somebody else, who has never been here.
  const elsewhere = await browser.newContext({ viewport: sizes.desktop });
  const guest = await elsewhere.newPage();
  const theirs = watch(guest);
  await open(guest, link);
  await expect(guest.getByRole("heading", { level: 2, name: "Fruit & more" })).toBeVisible();
  await expect(guest.getByRole("heading", { name: "3 steps" })).toBeVisible();
  await guest.getByRole("textbox", { name: "Your text" }).fill(messy.replace("\r", ""));
  await expect(guest.getByRole("textbox", { name: "Result" })).toHaveValue("FIG\nPEAR TREE");
  await settle(guest);
  await shoot(guest, "app-recipe-from-link");
  // It is still there after a reload, and once it is kept it belongs to them.
  await guest.reload();
  await guest.getByRole("button", { name: "Keep this recipe" }).click();
  await expect(guest.getByRole("textbox", { name: "Name" })).toHaveValue("Fruit & more");
  await expect(guest).not.toHaveURL(/#r=/);
  await kept(guest);
  await guest.reload();
  await expect(guest.getByRole("textbox", { name: "Name" })).toHaveValue("Fruit & more");
  await expect(guest.getByRole("button", { name: "Fruit & more", exact: true })).toHaveCount(1);
  // A second link in the same tab, cut off on its way.
  await open(guest, link.slice(0, -9));
  await expect(guest.getByRole("alert").filter({ hasText: "This link does not hold a whole recipe." })).toBeVisible();
  await settle(guest);
  await shoot(guest, "app-recipe-broken-link");
  await elsewhere.close();
  expect([...problems, ...theirs]).toEqual([]);
});

test("a recipe is written from nothing, step by step, with undo", async ({ page }) => {
  await open(page, "/recipes/");
  await page.getByRole("button", { name: "New recipe" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("New recipe");
  await page.getByRole("button", { name: "Add a step" }).click();
  await page.getByRole("button", { name: "Case", exact: true }).click();
  await page.getByRole("radio", { name: /^snake_case/ }).check();
  await page.getByRole("textbox", { name: "Your text" }).fill("Pie of the week");
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("pie_of_the_week");
  await settle(page);
  await shoot(page, "app-recipe-editor");
  await page.getByRole("button", { name: /^Take out/ }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("Pie of the week");
  await page.getByRole("textbox", { name: "Your text" }).press("Control+z");
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("pie_of_the_week");
});

test("two tabs leave each other's recipes alone", async ({ page, context }) => {
  const problems = watch(page);
  // An address can name one of the ready recipes, or be broken.
  await open(page, "/recipes/#ready-code");
  await expect(page.getByRole("heading", { level: 2, name: "Safe for code" })).toBeVisible();
  const second = await context.newPage();
  const elsewhere = watch(second);
  await open(second, "/recipes/#%");
  await expect(second.getByRole("heading", { level: 2, name: "Pasted from a PDF" })).toBeVisible();
  // It says so, instead of passing another recipe off as the one that was asked for.
  await expect(second.getByRole("alert").filter({ hasText: "is not in this browser" })).toBeVisible();

  // What one tab saves appears in the other one.
  await page.getByRole("button", { name: "Make a copy to change" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Safe for code 2");
  await expect(second.getByRole("button", { name: "Safe for code 2" })).toBeVisible();
  await second.getByRole("button", { name: "New recipe" }).click();
  await expect(page.getByRole("button", { name: "New recipe", exact: true })).toHaveCount(2);
  // The recipe that is open stays open, and a tool opened over there takes nothing away.
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Safe for code 2");
  await open(second, "/tools/text-cleaner/");
  await second.getByRole("button", { name: /^Favourite/ }).click();
  await kept(second);
  await page.reload();
  await expect(page.getByRole("button", { name: "Safe for code 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New recipe", exact: true })).toHaveCount(2);
  expect([...problems, ...elsewhere]).toEqual([]);
});

test("two tabs with different texts lose neither of them", async ({ page, context }) => {
  const problems = watch(page);
  const text = sheet(page, "Messy text");
  await open(page, "/tools/text-cleaner/");
  const second = await context.newPage();
  await open(second, "/tools/text-cleaner/");
  // Changes in the first second after opening count as those of the app itself.
  await second.waitForTimeout(2000);
  await text.fill("First tab");
  await kept(page);
  await sheet(second, "Messy text").fill("Second tab");
  await kept(second);
  // The sample in one tab does not throw away what the other one has written.
  await second.getByRole("button", { name: "Sample", exact: true }).click();
  await kept(second);
  await second.close();

  await page.reload();
  await expect(text).toHaveValue(/newsletter/);
  const offer = page.getByRole("button", { name: "Show the other one" });
  await expect(offer).toBeVisible();
  // The answer to the offer counts, also when the work has gone on in the meantime.
  await text.fill("Something new");
  await settle(page);
  await shoot(page, "app-other-tab");
  await offer.click();
  await expect(text).toHaveValue("First tab");
  await page.getByRole("button", { name: "Switch back" }).click();
  await expect(text).toHaveValue("Something new");
  await kept(page);

  // The list of what is stored knows both, and clearing takes both away.
  await open(page, "/privacy/");
  await expect(page.getByText("A version from another tab", { exact: true })).toBeVisible();
  await settle(page);
  await shoot(page, "app-privacy-two-tabs");
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear saved work" }).click();
  await expect(page.getByText(/^Nothing\. Once you work on a text/)).toBeVisible();
  await kept(page);
  await open(page, "/tools/text-cleaner/");
  await expect(text).toHaveValue(/newsletter/);
  await settle(page, 500);
  await expect(offer).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("messages leave the row of buttons free", async ({ page }) => {
  for (const size of ["desktop", "phone"] as const) {
    await page.setViewportSize(sizes[size]);
    await open(page, "/tools/text-cleaner/");
    const button = page.getByRole("button", { name: "Copy", exact: true });
    await button.click();
    const message = page.locator(".k-toast");
    await expect(message).toHaveCount(1);
    await settle(page);
    await shoot(page, `app-message-${size}`);
    const [above, below] = [await message.boundingBox(), await button.boundingBox()];
    if (!above || !below) throw new Error("The message or the button cannot be seen");
    expect(above.y + above.height, size).toBeLessThanOrEqual(below.y);
  }
});

test("no language cuts the words of the buttons under a result", async ({ page }) => {
  test.setTimeout(120_000);
  const languages = ["en", "ar", "bn", "de", "es", "fr", "hi", "id", "it", "ja", "ko", "nl", "pl", "pt", "ru", "tr", "uk", "ur", "vi", "zh"];
  const cut: string[] = [];
  for (const language of languages) {
    await page.setViewportSize(sizes.phone);
    await page.goto(`/tools/case-converter/?lang=${language}`);
    await page.waitForFunction((wanted) => document.documentElement.lang === wanted, language);
    await settle(page, 150);
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await page.waitForTimeout(80);
      const row = page.locator("[data-bench] button[aria-expanded]").locator("..");
      await expect(row.locator(":scope > button")).toHaveCount(4);
      // English has the room for words on an ordinary phone.
      if (language === "en" && width === 390) await expect(row).not.toHaveAttribute("data-tight");
      cut.push(
        ...(await row.evaluate((box, where) => {
          const edge = box.getBoundingClientRect();
          return [...box.querySelectorAll<HTMLElement>(":scope > button")].flatMap((button) => {
            const words = button.querySelector("span");
            // One pixel wide: only there for those who listen.
            const shown = words && words.clientWidth > 1 ? words : null;
            const frame = button.getBoundingClientRect();
            const inside = frame.left >= edge.left && frame.right <= edge.right;
            return inside && (!shown || shown.scrollWidth <= shown.clientWidth) ? [] : [`${where}: ${button.textContent}`];
          });
        }, `${language} ${width}`)),
      );
      // The step that is being tried out and the button that keeps it are in the window together.
      const keep = await page.locator("[data-desk-part] > ol > li:last-child").evaluate((step) => {
        const [first, last] = [step.firstElementChild, step.lastElementChild].map((part) => part?.getBoundingClientRect());
        return Boolean(first && last && Math.min(first.left, last.left) >= 0 && Math.max(first.right, last.right) <= document.documentElement.clientWidth);
      });
      if (!keep) cut.push(`${language} ${width}: the button that keeps the step`);
      // Its name breaks between words, not inside of one.
      const whole = await page.locator("[data-desk-part] > ol > li:last-child strong").evaluate((name) => {
        name.style.overflowWrap = "normal";
        const fits = name.scrollWidth <= name.clientWidth;
        name.style.overflowWrap = "";
        return fits;
      });
      if (!whole && width >= 360) cut.push(`${language} ${width}: a word in the name of the step`);
      if (width === 360 && ["en", "de", "ru"].includes(language)) await shoot(page, `app-row-${language}-phone`);
    }
  }
  expect(cut).toEqual([]);
});

/** Makes the words of the app as long as a wordy translation would. */
const stretch = (page: Page) =>
  page.evaluate(() => {
    // No word twice, when the same page is looked at in several states.
    const done = ((window as unknown as { longer?: WeakSet<Node> }).longer ??= new WeakSet<Node>());
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) if (!done.has(walker.currentNode)) nodes.push(walker.currentNode as Text);
    for (const node of nodes) {
      done.add(node);
      const words = node.data.trim();
      if (!/\p{L}{2,}/u.test(words) || node.parentElement?.closest("[data-kit], [translate=no]:not(html), [data-user-content], [aria-hidden=true], script, style, noscript, svg, textarea")) continue;
      const length = Math.ceil(words.length * (words.length < 12 ? 1.6 : 1.4));
      const longer = (words.includes(" ") ? `${words} ${words}` : words + words.toLowerCase()).slice(0, length).trim();
      node.data = node.data.replace(words, () => longer);
    }
  });

/** Words that are cut or stick out, and things to press that lie on top of each other. */
const crowded = (page: Page) =>
  page.evaluate(() => {
    const list: string[] = [];
    // An open window has the page to itself.
    const scope = document.querySelector("dialog:modal") ?? document.body;
    const say = (one: Element) => `${one.tagName.toLowerCase()} “${(one.getAttribute("aria-label") ?? one.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)}”`;
    const seen = (one: HTMLElement) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && one.getBoundingClientRect().width > 2 && one.getBoundingClientRect().height > 2;
    for (const element of scope.querySelectorAll<HTMLElement>("*")) {
      if (element.closest("[data-kit], [data-user-content], [translate=no], [aria-hidden=true], svg, textarea, select")) continue;
      const text = [...element.childNodes].find((node) => node.nodeType === 3 && (node.nodeValue ?? "").trim().length > 1);
      if (!text || !seen(element)) continue;
      const style = getComputedStyle(element);
      const across = /hidden|clip/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1;
      if (across || (style.webkitLineClamp !== "none" && element.scrollHeight > element.clientHeight + 2)) {
        list.push(`cut: ${say(element)}`);
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(text);
      const words = range.getBoundingClientRect();
      const frame = (element.closest("button, a, summary, label, li, td, th, p, h1, h2, h3") ?? element).getBoundingClientRect();
      if (words.right > frame.right + 1 || words.left < frame.left - 1) list.push(`sticks out: ${say(element)} by ${Math.round(Math.max(words.right - frame.right, frame.left - words.left))} px`);
    }
    /** The part of a thing that can be seen, and whether it floats above the page. */
    const place = (one: HTMLElement) => {
      let { left, top, right, bottom } = one.getBoundingClientRect();
      let floats = false;
      for (let up: HTMLElement | null = one; up; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (/fixed|sticky/.test(style.position)) floats = true;
        if (up === one || up === document.body || up === document.documentElement || style.overflowX === "visible") continue;
        const box = up.getBoundingClientRect();
        [left, top, right, bottom] = [Math.max(left, box.left), Math.max(top, box.top), Math.min(right, box.right), Math.min(bottom, box.bottom)];
      }
      return { one, left, top, right, bottom, floats };
    };
    const places = [...scope.querySelectorAll<HTMLElement>("button, a[href], summary, select, input")].filter((one) => !one.closest("[data-kit]") && seen(one)).map(place);
    places.forEach((a, index) => {
      for (const b of places.slice(index + 1)) {
        if (a.floats !== b.floats || a.one.contains(b.one) || b.one.contains(a.one)) continue;
        const [wide, high] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
        if (wide > 3 && high > 3) list.push(`on top of each other: ${say(a.one)} and ${say(b.one)}, ${Math.round(wide)} × ${Math.round(high)} px`);
      }
    });
    return list;
  });

/** What is wrong with a page whose words have become longer. The picture is taken when something is, or `always`. */
async function faults(page: Page, name: string, always = false): Promise<string[]> {
  // A drawer needs a moment to get out of the way when the page changes its layout.
  await page.waitForTimeout(450);
  await stretch(page);
  // Rows that measure themselves do so when their room changes, not when a test changes the words.
  const room = page.viewportSize();
  if (room) await page.setViewportSize({ ...room, width: room.width - 1 });
  await page.waitForTimeout(150);
  const found = [...(await overflow(page)), ...(await crowded(page))].map((one) => `${name}: ${one}`);
  if (always || found.length) await shoot(page, `app-long-${name}`);
  return found;
}

/** The words may have become longer by then, but they still begin the same way. */
const press = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) }).first().click();
const states: [name: string, address: string, sizes: Size[], reach: (page: Page) => Promise<unknown>][] = [
  [
    "fixed",
    "/",
    ["phone", "desktop"],
    async (page) => {
      await press(page, "Fix everything");
      await expect(page.getByRole("heading", { name: "Nothing left to fix." })).toBeVisible();
    },
  ],
  [
    "chain",
    "/",
    ["phone", "tablet", "desktop"],
    async (page) => {
      await press(page, "Fix everything");
      await page.getByRole("link", { name: /^Open in the text cleaner/ }).click();
      await expect(chips(page)).toHaveCount(3);
    },
  ],
  ["options", "/tools/line-tools/", ["phone"], (page) => press(page, "Options")],
  ["continue", "/tools/text-cleaner/", ["phone", "desktop"], (page) => press(page, "Continue with…")],
  ["menu", "/tools/text-cleaner/", ["phone", "desktop"], (page) => press(page, "Recipes")],
  ["save", "/tools/text-cleaner/", ["desktop"], (page) => press(page, "Save as recipe")],
  ["files", "/recipes/", ["phone", "desktop"], (page) => press(page, "On many files")],
  ["editor", "/recipes/", ["phone", "tablet", "desktop"], (page) => press(page, "Make a copy to change")],
];
for (const [name, address, where, reach] of states) {
  for (const size of where) {
    test(`longer words fit into "${name}" on a ${size}`, async ({ page }) => {
      await page.setViewportSize(sizes[size]);
      await open(page, address);
      await settle(page);
      await stretch(page);
      await reach(page);
      expect(await faults(page, `${name}-${size}`, true)).toEqual([]);
    });
  }
}

for (const half of [0, 1]) {
  test(`words of a longer language still fit everywhere, half ${half + 1}`, async ({ page }) => {
    test.setTimeout(240_000);
    const found: string[] = [];
    for (const route of routes().filter((_, index) => index % 2 === half)) {
      await page.setViewportSize(sizes.desktop);
      await open(page, route);
      await settle(page);
      for (const [name, size] of Object.entries({ ...sizes, laptop: { width: 1180, height: 800 }, narrow: { width: 1024, height: 768 }, small: { width: 360, height: 740 } })) {
        await page.setViewportSize(size);
        found.push(...(await faults(page, `${nameOf(route)}-${name}`)));
      }
    }
    expect(found).toEqual([]);
  });
}

/** Scrolls something up as far as the page goes, and says where it is then and whether a press would reach it. */
const atTop = (one: Locator) =>
  one.evaluate((element) => {
    // More than once: buttons that stay at the lower edge of the window only move when the end of their sheet has come.
    for (let i = 0; i < 5; i += 1) window.scrollBy({ top: element.getBoundingClientRect().top - 10, behavior: "instant" });
    const { left, top, width, height } = element.getBoundingClientRect();
    const free = element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    window.scrollTo({ top: 0, behavior: "instant" });
    return { free, top: Math.round(top) };
  });

test("hidden characters are named and taken out", async ({ page }) => {
  await open(page, "/tools/hidden-characters/");
  await expect(page.getByText("eat more pie")).toBeVisible();
  // The buttons under a sheet can still be pressed when it has nearly left the window.
  const button = await atTop(page.getByRole("button", { name: "Paste", exact: true }));
  expect(button.free).toBe(true);
  expect(button.top).toBeLessThanOrEqual(40);
  await sheet(page).fill("pass\u200bword\u00a0for p\u0430ypal\u00ad.com\u202e");
  const table = page.getByRole("table");
  for (const name of ["Zero width space", "No-break space", "Soft hyphen", "Right-to-left override"]) await expect(table.getByText(name, { exact: true })).toBeVisible();
  await expect(table.getByText("U+0430")).toBeVisible();
  const { name, text } = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(name).toBe("textkit-plain.txt");
  expect(text).toBe("password for paypal.com");
  await shoot(page, "app-hidden-found");
  await page.getByRole("button", { name: "Plain", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveValue("password for paypal.com");
});

test("two texts are compared, swapped and walked through", async ({ page }) => {
  await open(page, "/tools/text-diff/");
  await sheet(page, "Original").fill("one\ntwo\nthree\nfour");
  await sheet(page, "Changed").fill("one\n2\nthree\nfour\nfive");
  await expect(page.getByText("2 lines added")).toBeVisible();
  await expect(page.getByText("1 line removed")).toBeVisible();
  await page.getByRole("button", { name: "Next change" }).click();
  await expect(page.getByText("1 of 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Swap the two texts" }).click();
  await expect(sheet(page, "Original")).toHaveValue("one\n2\nthree\nfour\nfive");
  await expect(page.getByText("2 lines removed")).toBeVisible();
  const { name, text } = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(name).toBe("textkit-diff.txt");
  expect(text).toContain("- 2\n");
  expect(text).toContain("+ two\n");
});

test("a comparison shows itself, and nothing that differs is passed over", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await open(page, "/tools/text-diff/");
  // Several lines of it are in the window without scrolling.
  const rows = page.getByRole("region", { name: "Differences" }).getByRole("row");
  await expect(rows.nth(4)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Inline", exact: true }).click();
  await expect(page.getByRole("columnheader", { name: "Original text" })).toHaveCount(0);

  // The last line break is no line, and still it is told.
  await sheet(page, "Original").fill("one\ntwo\n");
  await sheet(page, "Changed").fill("one\ntwo");
  await expect(page.getByText("Only the original ends with a line break.")).toBeVisible();
  // Two files with the same words and different line breaks are not the same.
  await choose(page, page.locator('[data-place="text"]').getByRole("button", { name: "Open file" }), file("mine.txt", "one\r\ntwo\r\n"));
  await choose(page, page.locator('[data-place="other"]').getByRole("button", { name: "Open file" }), file("yours.txt", "one\ntwo\n"));
  await expect(page.getByText("The words are the same.")).toBeVisible();
  await expect(page.getByText("The original has the line breaks of Windows, the changed text has plain ones.")).toBeVisible();
  await page.getByRole("button", { name: "Swap the two texts" }).click();
  await expect(page.getByText("The changed text has the line breaks of Windows, the original has plain ones.")).toBeVisible();

  // A line break between two words has a sign of its own.
  await page.getByRole("button", { name: "Words", exact: true }).click();
  await sheet(page, "Original").fill("one two");
  await sheet(page, "Changed").fill("one\ntwo");
  const added = page.locator('[data-place="result"] ins');
  await expect(added).toHaveCount(1);
  expect(await added.locator("i").evaluate((sign) => getComputedStyle(sign, "::before").content)).toContain("↵");
});

test("from change to change also leads to the end of a long comparison", async ({ page }) => {
  await open(page, "/tools/text-diff/");
  const lines = Array.from({ length: 6000 }, (_, index) => `Line ${index + 1}`);
  await paste(sheet(page, "Original"), lines.join("\n"));
  await paste(sheet(page, "Changed"), lines.with(9, "Line ten").with(5499, "Line fifty-five hundred").join("\n"));
  await expect(page.getByText("2 lines added")).toBeVisible();
  const next = page.getByRole("button", { name: "Next change" });
  await next.click();
  await expect(page.getByText("1 of 2", { exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByText("2 of 2", { exact: true })).toBeVisible();
  const far = page.getByRole("row").filter({ hasText: "Line fifty-five hundred" });
  await expect(far).toBeInViewport();
  await expect(far).toBeFocused();
  await page.getByRole("button", { name: "Show what comes before" }).click();
  await expect(page.getByRole("row").filter({ hasText: /Line 4500(?!\d)/ }).first()).toBeAttached();
});

test("a tool opens with what the front page says about the text", async ({ page }) => {
  const problems = watch(page);
  const text = "Tea and pie. Pie for all, and a pie tin.\nWrite to mira@pie.example or tom@pie.example.";
  const index = page.getByRole("region", { name: "Every tool, tried on this text" });
  const begin = async () => {
    await open(page, "/");
    await sheet(page).fill(text);
  };
  await begin();
  const row = index.getByRole("link", { name: /^Find & replace/ });
  // Three times in the sentences and once in each address, as the tool finds it too.
  await expect(row).toContainText("“pie” comes up 5 times");
  await row.click();
  await expect(page.getByRole("textbox", { name: "Find", exact: true })).toHaveValue("pie");
  await expect(page.locator('[data-place="result"]').getByText("5 matches replaced")).toBeVisible();

  await begin();
  await expect(index.getByRole("link", { name: /^Extractors/ })).toContainText("mira@pie.example and 1 more");
  await index.getByRole("link", { name: /^Extractors/ }).click();
  await expect(page.getByRole("textbox", { name: "Found" })).toHaveValue("mira@pie.example\ntom@pie.example");

  await begin();
  await index.getByRole("link", { name: /^Generators/ }).click();
  await expect(page.getByRole("textbox", { name: "Slugs" })).toHaveValue(/^tea-and-pie-pie-for-all/);
  expect(problems).toEqual([]);
});

test("a small screen says what a tool has found right beside the text", async ({ page }) => {
  const sample = "a sample, paste your own over it";
  // On a phone the result is behind another tab.
  await page.setViewportSize(sizes.phone);
  const missing: string[] = [];
  for (const slug of toolSlugs.filter((one) => one !== "text-generator")) {
    await open(page, `/tools/${slug}/`);
    await settle(page);
    const said = page.locator('[data-place="text"] > header p').filter({ visible: true }).filter({ hasNotText: sample });
    if (!(await said.count())) missing.push(slug);
    else await expect(said.last()).toBeInViewport({ ratio: 1 });
    if (slug === "find-replace") await expect(said).toHaveText(/^\d+ match(es)? replaced$/);
  }
  expect(missing).toEqual([]);
  // On a tablet the three views leave little room above the result.
  await page.setViewportSize(sizes.tablet);
  await open(page, "/tools/find-replace/");
  await expect(page.locator('[data-place="result"] > header').getByText(/^\d+ match(es)? replaced$/)).toBeInViewport({ ratio: 1 });
});

test("sheets that lie side by side begin and end on one line, also with long words", async ({ page }) => {
  test.setTimeout(120_000);
  const crooked: string[] = [];
  for (const slug of toolSlugs) {
    for (const [name, size] of Object.entries({ desktop: sizes.desktop, laptop: { width: 1180, height: 800 }, tablet: sizes.tablet })) {
      await page.setViewportSize(size);
      await open(page, `/tools/${slug}/`);
      await settle(page);
      for (const words of ["own", "long"]) {
        if (words === "long") {
          await stretch(page);
          await page.setViewportSize({ ...size, width: size.width - 1 });
          await page.waitForTimeout(150);
        }
        const found = await page.evaluate(() => {
          const slots = [...document.querySelectorAll("[data-bench] [data-place] > div:not([data-natural])")].filter((one) => one.querySelector("[data-sheet]")).map((one) => one.getBoundingClientRect());
          return slots.flatMap((a, index) =>
            slots
              .slice(index + 1)
              // Side by side, not one above the other.
              .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) <= 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 40)
              .filter((b) => Math.abs(a.top - b.top) > 1 || Math.abs(a.bottom - b.bottom) > 1)
              .map((b) => `${a.top}–${a.bottom} beside ${b.top}–${b.bottom}`),
          );
        });
        crooked.push(...found.map((one) => `${slug} ${name}, ${words} words: ${one}`));
      }
    }
  }
  expect(crooked).toEqual([]);
});

test("the counter, the readability checker and the generators answer", async ({ page }) => {
  await open(page, "/tools/word-counter/");
  await sheet(page).fill("Pie is good. Pie is very good, said the family 👨‍👩‍👧.");
  await expect(page.getByText("10 words").first()).toBeVisible();
  await open(page, "/tools/readability/");
  const bars = page.getByRole("slider");
  await bars.focus();
  await page.keyboard.press("Home");
  const first = await bars.getAttribute("aria-valuetext");
  await page.keyboard.press("ArrowRight");
  expect(await bars.getAttribute("aria-valuetext")).not.toBe(first);
  await open(page, "/tools/text-generator/");
  await expect(page.getByRole("textbox", { name: /Lorem|Result|text/i }).first()).toHaveValue(/ipsum/i);
});

test("wrong files, broken patterns and empty sheets explain themselves", async ({ page }) => {
  await open(page, "/tools/text-cleaner/");
  await sheet(page, "Messy text").fill("one  two");
  await expect(page.getByRole("textbox", { name: "Clean text" })).toHaveValue("one two");
  await sheet(page, "Messy text").click();
  const chooser = page.waitForEvent("filechooser");
  // Once through the page, so that the browser knows who answers the file window before the key arrives.
  await page.evaluate(() => undefined);
  await page.keyboard.press("Control+o");
  await (await chooser).setFiles(file("holiday.txt", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 1, 0, 2, 0, 0, 7, 0, 0])));
  await expect(page.getByText(/holiday\.txt/)).toBeVisible();
  await shoot(page, "app-wrong-file");
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeDisabled();
  await settle(page);
  await shoot(page, "app-empty");

  await open(page, "/tools/find-replace/");
  await page.getByRole("checkbox", { name: "Regular expression" }).check();
  const pattern = page.getByRole("textbox", { name: "Find (regular expression)" });
  // In words that help, and not in those of the browser.
  for (const [wrong, words] of [
    ["(", "A ( is never closed."],
    ["pie)", "A ) was never opened."],
    ["[a-", "A [ is never closed."],
    ["[z-a]", "A range in [ ] runs backwards."],
    ["*", "Nothing stands in front of * + ? or {2} to be repeated."],
    ["a{5,2}", "The first number has to be the smaller one"],
  ]) {
    await pattern.fill(wrong);
    await expect(page.getByText(words)).toBeVisible();
  }
  await settle(page);
  await shoot(page, "app-pattern-error");
});

test("the shortcut for files also leads somewhere before the first click", async ({ page }) => {
  await open(page, "/");
  await settle(page);
  let opened = false;
  const chooser = page.waitForEvent("filechooser").then((window) => {
    opened = true;
    return window;
  });
  // Whether a shortcut alone may open the file window is up to the browser. Where it may not, a button appears that does.
  const message = page.locator(".k-toast");
  await expect(async () => {
    await page.keyboard.press("Control+o");
    await page.waitForTimeout(300);
    expect(opened || (await message.isVisible())).toBe(true);
  }).toPass();
  test.info().annotations.push({ type: "file window", description: opened ? "opened by the shortcut" : "opened by the button" });
  if (!opened) await message.getByRole("button", { name: "Open file" }).click();
  await (await chooser).setFiles(file("letter.txt", "Dear  oven,"));
  await expect(sheet(page)).toHaveValue("Dear  oven,");
  await expect(page.locator("[data-note]")).toHaveCount(1);
});

test("a pattern that never ends is stopped, and the page stays awake", async ({ page }) => {
  await open(page, "/tools/find-replace/");
  await sheet(page).fill(`${"a".repeat(40)}!`);
  await page.getByRole("checkbox", { name: "Regular expression" }).check();
  await page.getByRole("textbox", { name: "Find (regular expression)" }).fill("(a+)+$");
  await page.getByRole("checkbox", { name: "Match case" }).check({ timeout: 2000 });
  await expect(page.getByRole("alert").filter({ hasText: "took too long" })).toBeVisible({ timeout: 20_000 });
});

test("a text of more than a million characters is worked on in the background", async ({ page }) => {
  const line = "The quick brown fox  jumps over the lazy dog.\n";
  const long = line.repeat(26_000);
  await open(page, "/tools/text-cleaner/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open file" }).click();
  await (await chooser).setFiles(file("long.txt", long));
  await expect(page.getByText(/^Large text:/)).toBeVisible();
  await settle(page, 1500);
  const { name, text } = await saved(page, () => page.getByRole("button", { name: "Download" }).click());
  expect(name).toBe("long-clean.txt");
  expect(text.length).toBe(long.length - 26_000);
  expect(text).not.toContain("  ");
  await shoot(page, "app-long-text");
  // It cannot be typed into, but another text can be pasted over it.
  await page.evaluate(() => navigator.clipboard.writeText("short  now"));
  await sheet(page, "Messy text").focus();
  await page.keyboard.press("Control+v");
  await expect(sheet(page, "Messy text")).toHaveValue("short  now");
  await expect(page.getByRole("textbox", { name: "Clean text" })).toHaveValue("short now");
});

test("a long text full of marks stays quick to work in", async ({ page }) => {
  const long = "Dear Mira,  the the oven is “broken” again .\n".repeat(900);
  // The front page marks everything it knows, the cleaner only what its options are about to change.
  for (const [address, name, marks] of [["/", "Your text", 2000], ["/tools/text-cleaner/", "Messy text", 800]] as const) {
    await open(page, address);
    const field = sheet(page, name);
    const pasted = await timed(page, `${address} pasted`, () => paste(field, long));
    await expect(field).toHaveValue(long);
    await expect.poll(() => page.locator("[data-kinds]").count()).toBeGreaterThan(marks);
    await settle(page);
    // The marks of all other paragraphs stay the same pieces of the page.
    await page.evaluate(() => document.querySelectorAll("[data-kinds]").forEach((mark) => Object.assign(mark, { old: true })));
    const typed = await timed(page, `${address} six letters typed`, () => page.keyboard.type("Thanks"));
    await expect(field).toHaveValue(`${long}Thanks`);
    await settle(page);
    const stayed = await page.evaluate(() => {
      const all = [...document.querySelectorAll("[data-kinds]")];
      return all.filter((mark) => "old" in mark).length / all.length;
    });
    expect(stayed).toBeGreaterThan(0.95);
    expect(pasted).toBeLessThan(8000);
    expect(typed).toBeLessThan(6000);
  }
});

test.describe("on a later visit", () => {
  // Everywhere else the tests keep the stored copy of the app out of the way.
  test.use({ serviceWorkers: "allow" });

  test("long texts and endless patterns stay in the background, also without a connection", async ({ page, context }) => {
    await page.goto("/tools/text-cleaner/");
    await timed(page, "kept on the device", () => page.waitForFunction(() => document.documentElement.dataset.offline === "ready", undefined, { timeout: 40_000 }));
    await context.setOffline(true);
    await timed(page, "opened without a connection", () => open(page, "/tools/text-cleaner/"));
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await timed(page, "a long text", async () => {
      await paste(sheet(page, "Messy text"), "two  words\n".repeat(4000));
      await expect(page.getByRole("textbox", { name: "Clean text" })).toHaveValue(/^two words\ntwo words\n/);
    });
    // A worker that cannot start is given up for good, and the page has to do the work itself.
    await expect.poll(() => page.workers().length).toBe(1);

    await timed(page, "the next tool", () => open(page, "/tools/find-replace/"));
    await sheet(page).fill(`${"a".repeat(40)}!`);
    await page.getByRole("checkbox", { name: "Regular expression" }).check();
    await page.getByRole("textbox", { name: "Find (regular expression)" }).fill("(a+)+$");
    await expect(page.getByRole("alert").filter({ hasText: "took too long" })).toBeVisible({ timeout: 20_000 });
  });
});

test("the cleaner marks what every fix touches", async ({ page }) => {
  await open(page, "/tools/text-cleaner/");
  const marks = page.locator("[data-sheet] mark");
  // The sample comes with everything switched on that it needs.
  await expect(marks.filter({ hasText: "&nbsp;" })).toHaveCount(1);
  await expect(marks.filter({ hasText: "🎉" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Strip emoji" }).check();
  await expect(marks.filter({ hasText: "🎉" })).toHaveCount(1);
  // With a text of one's own the marks follow the typing, and go with the switch.
  await sheet(page, "Messy text").fill("Pie  and 🎉");
  await expect(marks.filter({ hasText: /^ {2}$/ })).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Make double spaces single" }).uncheck();
  await expect(marks.filter({ hasText: /^ {2}$/ })).toHaveCount(0);
  await expect(marks).toHaveText(["🎉"]);
});

test("the index finds a feature and opens its tool ready to use", async ({ page }) => {
  await open(page, "/tools/");
  await page.keyboard.press("/");
  await page.keyboard.type("snake");
  await expect(page.getByRole("link", { name: /^snake_case/ })).toBeVisible();
  await shoot(page, "app-index-search");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/case-converter\/\?case=snake$/);
  await expect(page.getByRole("radio", { name: /^snake_case/ })).toBeChecked();
  await open(page, "/tools/");
  await page.getByRole("searchbox").fill("zzzz");
  await expect(page.getByText(/^Nothing matches/)).toBeVisible();
});

test("an own text comes back without the sample in front of it", async ({ page }) => {
  // Notes in every frame which text can be seen on the sheet.
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      const field = document.querySelector("textarea");
      if (field && getComputedStyle(field).visibility === "visible") seen.add(field.value.slice(0, 12));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await open(page, "/");
  await sheet(page).fill("My own words, and nobody else's.");
  await kept(page);
  await page.reload();
  await expect(sheet(page)).toHaveValue(/^My own words/);
  await settle(page);
  expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual(["My own words"]);
});

test("a phone keeps the chain and its buttons in one row", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize(sizes.phone);
  await open(page, "/");
  await page.getByRole("button", { name: "Fix everything" }).click();
  await page.getByRole("link", { name: "Open in the text cleaner" }).click();
  await expect(chips(page)).toHaveCount(3);
  await settle(page);
  expect(await overflow(page)).toEqual([]);
  await expect(page.getByRole("button", { name: "Keep this step" })).toBeInViewport({ ratio: 1 });
  await shoot(page, "app-chain-phone");
  // The row of buttons at the lower edge leaves the end of the page free.
  expect((await atTop(page.getByRole("link", { name: "Part of Loadout" }))).free).toBe(true);
  await page.getByRole("button", { name: "Recipes", exact: true }).click();
  await settle(page);
  await shoot(page, "app-recipe-menu-phone");
  await page.getByRole("button", { name: "Save as recipe" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Name" })).toBeFocused();
  await settle(page);
  await shoot(page, "app-save-recipe-phone");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue with…" }).click();
  await settle(page);
  await shoot(page, "app-continue-menu-phone");
  expect(problems).toEqual([]);
});

test("saved work can be looked up and cleared for good", async ({ page }) => {
  await open(page, "/tools/text-cleaner/");
  await sheet(page, "Messy text").fill("one  two");
  await page.getByRole("button", { name: /^Favourite/ }).click();
  await kept(page);
  await open(page, "/privacy/");
  await expect(page.getByText("The text on your desk", { exact: true })).toBeVisible();
  await expect(page.getByText("2 words")).toBeVisible();
  await settle(page);
  await shoot(page, "app-privacy");
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear saved work" }).click();
  await expect(page.getByText(/^Nothing\. Once you work on a text/)).toBeVisible();
  await kept(page);
  await open(page, "/tools/text-cleaner/");
  await expect(sheet(page, "Messy text")).toHaveValue(/newsletter/);
});

test("an address that does not exist suggests the right tool", async ({ page }) => {
  await page.goto("/tools/sort-lines/", { waitUntil: "load" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page could not be found");
  await expect(page.getByRole("link", { name: "Line tools" })).toBeVisible();
  await settle(page);
  await shoot(page, "app-not-found");

  // An address with a broken sign in it. No server of files knows what to do with one, so the page is handed over here.
  const problems = watch(page);
  await page.route(/%E0%A4%A/, (route) => route.fulfill({ path: "out/404.html", contentType: "text/html" }));
  await page.goto("/word-counter-%E0%A4%A/", { waitUntil: "load" });
  await expect(page.getByRole("link", { name: "Word and character counter" })).toBeVisible();
  expect(problems.filter((one) => one.startsWith("error"))).toEqual([]);
});

for (const slug of toolSlugs) {
  test(`${slug} looks right on every screen and in long languages`, async ({ page }) => {
    const wide: string[] = [];
    for (const [size, viewport] of Object.entries(sizes) as [Size, { width: number; height: number }][]) {
      await page.setViewportSize(viewport);
      await open(page, `/tools/${slug}/`);
      await settle(page);
      for (const guilty of await overflow(page)) wide.push(`${size}: ${guilty}`);
      await shoot(page, `tool-${slug}-${size}`);
    }
    await page.getByRole("button", { name: "Options", exact: true }).click().catch(() => undefined);
    for (const language of ["de", "ar"]) {
      await page.evaluate((lang) => localStorage.setItem("loadout.language", lang), language);
      for (const size of ["phone", "desktop"] as const) {
        await page.setViewportSize(sizes[size]);
        await open(page, `/tools/${slug}/`);
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await settle(page);
        for (const guilty of await overflow(page)) wide.push(`${language} ${size}: ${guilty}`);
        await shoot(page, `tool-${slug}-${language}-${size}`);
      }
    }
    expect(wide).toEqual([]);
  });
}

test("the front page looks right in German, Arabic and Japanese", async ({ page }) => {
  await open(page, "/");
  const wide: string[] = [];
  for (const language of ["de", "ar", "ja"]) {
    await page.evaluate((lang) => localStorage.setItem("loadout.language", lang), language);
    for (const size of ["desktop", "phone"] as const) {
      await page.setViewportSize(sizes[size]);
      await open(page, "/");
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await settle(page, 900);
      for (const guilty of await overflow(page)) wide.push(`${language} ${size}: ${guilty}`);
      await shoot(page, `app-home-${language}-${size}`);
    }
  }
  expect(wide).toEqual([]);
});
