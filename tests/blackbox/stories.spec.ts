import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  bin,
  confirmDelete,
  countOf,
  createByDrag,
  downloadFrom,
  drag,
  dragFromList,
  expectEarned,
  fieldOf,
  fillField,
  focusedNode,
  goBack,
  importAndOpen,
  importFile,
  listed,
  namesUnder,
  openAchievements,
  openNode,
  openTree,
  signUpAndVerify,
  templateFile,
  typeInto,
  waitForSaved,
} from "./actions";

const TALE = "# Tale\n\nOpening notes\n\n## Part\n\nPart notes\n\n### Scene\n\nAlpha beta gamma\n\n## Ending\n\nThe end\n";

/** Expects the Account page to show the word total. */
async function expectWordTotal(page: Page, total: number): Promise<void> {
  await page.goto("/account");
  await expect(page.getByRole("main").getByText(`${total} of 25,000 words`)).toBeVisible();
}

/** Expects a text to show its emphases and lists, with no marks. */
async function expectFormatted(shown: Locator): Promise<void> {
  await expect(shown.locator("strong")).toHaveText(["strong", "loud"]);
  await expect(shown.locator("em")).toHaveText(["soft", "last"]);
  await expect(shown.getByRole("list").filter({ hasText: "apples" }).getByRole("listitem")).toHaveText(["apples", "pears"]);
  await expect(shown.getByRole("list").filter({ hasText: "first" }).getByRole("listitem")).toHaveText(["first", "second"]);
  await expect(shown).not.toContainText("*");
}

test("Stories: start from a Template, limit, write, tick, format", async ({ page }) => {
  await signUpAndVerify(page, "stories");
  const branches = [{ name: "Alpha", text: "Notes on alpha", wordWeight: 60 }, { name: "Beta", wordWeight: 40 }];
  await importAndOpen(page, "Templates", templateFile("Saga", branches));

  await test.step("UC-21 Start from a Template", async () => {
    await page.goto("/stories");
    await drag(page, page.getByRole("button", { name: "Drag Template Saga", exact: true }), page.getByRole("list", { name: "Stories", exact: true }));
    await listed(page, "Stories").filter({ hasText: "Saga" }).click({ delay: 150 });
    await expect.poll(() => namesUnder(page)).toEqual(["Alpha", "Beta"]);
    await expect(countOf(page, "Saga")).toHaveText(/^0 words/);
    await expect(fieldOf(page, "Text", "Alpha")).toHaveText("Notes on alpha");
  });

  await test.step("UC-24 Set a word limit", async () => {
    await fillField(page.getByRole("textbox", { name: "Word limit", exact: true }), "10");
    await expect(countOf(page, "Alpha")).toHaveText(/\/\s*6 words/);
    await expect(countOf(page, "Beta")).toHaveText(/\/\s*4 words/);
  });

  await test.step("UC-22, UC-23 Add a leaf, and a branch from a Template", async () => {
    await openNode(page, "Beta");
    await createByDrag(page, "leaf", "Scene", "Under Beta");
    await drag(page, page.getByRole("button", { name: "Drag Template Alpha", exact: true }), page.getByRole("list", { name: "Under Beta", exact: true }));
    await expect.poll(async () => (await namesUnder(page)).sort()).toEqual(["Alpha", "Scene", "Untitled"]);
  });

  await test.step("UC-25, UC-26 Write in a leaf up to its hard stop", async () => {
    await typeInto(page, "Scene", "one two three four five");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(fieldOf(page, "Text", "Scene")).toHaveText("one two three four");
    for (const name of ["Scene", "Beta"]) await expect(countOf(page, name)).toHaveText(/^4\s*\/\s*4 words/);
  });

  await test.step("UC-29 Tick done", async () => {
    // A node's own Done mark, not its children's.
    const doneMark = focusedNode(page, "Beta").locator(":scope > :not(ul)").getByText("Done", { exact: true });
    await page.getByRole("checkbox", { name: "Done: Scene" }).check();
    await page.getByRole("checkbox", { name: "Done: Untitled" }).first().check();
    await expect(doneMark).toHaveCount(0);
    await page.getByRole("button", { name: "Drag Alpha", exact: true }).scrollIntoViewIfNeeded();
    await drag(page, page.getByRole("button", { name: "Drag Alpha", exact: true }), bin(page));
    await expect(doneMark).toHaveCount(1);
  });

  await test.step("UC-95, UC-96 Bold, italics, and lists", async () => {
    await goBack(page, "Saga");
    await fillField(page.getByRole("textbox", { name: "Word limit", exact: true }), "1000");
    await openNode(page, "Beta");
    const box = fieldOf(page, "Text", "Untitled");
    await typeInto(page, "Untitled", "**strong** *soft* plain ");
    await box.press("Control+b");
    await box.pressSequentially("loud");
    await box.press("Control+b");
    await box.pressSequentially(" last");
    await box.press("Control+Shift+ArrowLeft");
    await box.press("Control+i");
    await box.press("End");
    for (const line of ["", "- apples", "pears", "", "1. first", "second"]) {
      await box.press("Enter");
      await box.pressSequentially(line);
    }
    await expectFormatted(box);
    await expect(countOf(page, "Untitled")).toHaveText(/^9\b/);
    await box.blur();
    await waitForSaved(page);
    await page.reload();
    await expectFormatted(box);
  });

  await test.step("UC-84, UC-85 Story and Template achievements", async () => {
    await openAchievements(page);
    await expectEarned(page, ["Once upon a time", "Blueprint", "By the book"]);
  });
});

test("Stories: files, search, archive, word total, delete", async ({ page }) => {
  await signUpAndVerify(page, "lists");
  const search = page.getByRole("searchbox", { name: "Search", exact: true });
  const results = page.getByRole("list", { name: "Search results", exact: true }).getByRole("link");

  await test.step("UC-39, UC-40 Import a Story, and plain text", async () => {
    await importAndOpen(page, "Templates", templateFile("Tale Plan", []));
    await importAndOpen(page, "Stories", { name: "Loose Notes.md", text: "A tale told plainly." });
    await expect(page.getByRole("checkbox", { name: /^Done: / })).toHaveCount(1);
    await importAndOpen(page, "Stories", { name: "Tale.md", text: TALE });
    await expect.poll(() => namesUnder(page)).toEqual(["Part", "Ending"]);
    await expect(fieldOf(page, "Text", "Ending")).toHaveText("The end");
  });

  await test.step("UC-37, UC-38 Export a Story", async () => {
    expect(await downloadFrom(page, "Export with headings")).toEqual({ name: "Tale.md", text: TALE });
    expect((await downloadFrom(page, "Export text only")).text).toBe("Alpha beta gamma\n\nThe end\n");
  });

  await test.step("UC-33 Search", async () => {
    await search.fill("tale");
    await expect(results).toHaveText(["Tale", "Tale Plan"]);
    await results.filter({ hasText: "Tale Plan" }).click();
    await expect(page).toHaveURL(/\/templates\/.+/);
    await expect(focusedNode(page, "Tale Plan")).toBeVisible();
    await fillField(fieldOf(page, "Name", "Tale Plan"), "Tale Map");
    await search.fill("map");
    await expect(results).toHaveText(["Tale Map"]);
    await search.fill("");
  });

  await test.step("UC-35, UC-45 Archive a Story; the word total keeps it", async () => {
    await openTree(page, "Stories", "Loose Notes");
    const rootHandle = focusedNode(page, "Loose Notes").getByRole("button", { name: "Drag Loose Notes", exact: true });
    await drag(page, rootHandle, page.getByRole("button", { name: "Archive", exact: true }));
    await expect(page).toHaveURL(/\/stories$/);
    await expect(listed(page, "Stories")).toHaveText(["Tale"]);
    await expectWordTotal(page, 9);
    await expect(page.getByRole("main")).toContainText(/free plan/i);
  });

  await test.step("UC-34, UC-36 Search the Archive, and restore a Story", async () => {
    await search.fill("loose");
    await results.click();
    await expect(fieldOf(page, "Text", "Untitled")).toHaveText("A tale told plainly.");
    await page.goto("/archive");
    await dragFromList(page, "Loose Notes", page.getByRole("button", { name: "Restore", exact: true }));
    await expect(listed(page, "Archive")).toHaveCount(0);
  });

  await test.step("UC-32 Delete a Story", async () => {
    await page.goto("/stories");
    await expect(listed(page, "Stories")).toHaveCount(2);
    await dragFromList(page, "Tale", bin(page));
    await confirmDelete(page, "Tale");
    await expect(listed(page, "Stories")).toHaveText(["Loose Notes"]);
    await expectWordTotal(page, 4);
  });
});

const SHELF = "[aria-label=Shelf]";

/** Returns a script reading how far a scrolling box's edge fades. */
const edgeFade = (selector: string, edge: "top" | "bottom"): string =>
  `getComputedStyle(document.querySelector("${selector}")).getPropertyValue("--fade-${edge}")`;

/** Returns so many short paragraphs, parted by blank lines. */
const paragraphs = (count: number): string =>
  Array.from({ length: count }, (_, index) => `Line ${index} of a long text that runs on.`).join("\n\n");

test("Stories: long text on one screen", async ({ page }) => {
  await signUpAndVerify(page, "long-text");
  const branches = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"].map((name) => ({ name, text: paragraphs(4) }));
  await importAndOpen(page, "Templates", templateFile("Shelved", branches));
  await importAndOpen(page, "Stories", { name: "Long.md", text: `# Long\n\n${paragraphs(10)}\n\n## Scene\n\n${paragraphs(60)}\n` });
  const pageScroll = () => page.evaluate("document.documentElement.scrollHeight - innerHeight");
  const showAll = page.getByRole("button", { name: "Show all the text" });

  await test.step("UC-97 Long text on one screen", async () => {
    await expect.poll(pageScroll).toBe(0);
    const note = fieldOf(page, "Text", "Long");
    const cutHeight = (await note.boundingBox())?.height ?? Number.NaN;
    await showAll.first().click();
    await expect.poll(async () => (await note.boundingBox())?.height ?? 0).toBeGreaterThan(cutHeight * 1.5);
    await expect.poll(pageScroll).toBe(0);
    await expect.poll(() => page.evaluate(edgeFade("main", "bottom"))).not.toBe("0px");

    await openNode(page, "Scene");
    const viewport = page.viewportSize()?.height ?? Number.NaN;
    const weight = fieldOf(page, "Word weight", "Scene");
    await expect.poll(async () => (await weight.boundingBox())?.y ?? 0).toBeGreaterThan(viewport - 150);
    await expect(focusedNode(page, "Scene").getByRole("button", { name: "Show all the text" })).toBeVisible();
    await expect.poll(pageScroll).toBe(0);

    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.reload();
    const shelf = page.getByRole("list", { name: "Shelf" });
    const shelfBottom = async () => {
      const box = await shelf.boundingBox();
      return box === null ? 0 : box.y + box.height;
    };
    await expect.poll(shelfBottom).toBeGreaterThan(1100 - 80);
    await expect.poll(() => page.evaluate(edgeFade(SHELF, "bottom"))).not.toBe("0px");
    await page.evaluate(`document.querySelector("${SHELF}").scrollTop = 1e6`);
    await expect.poll(() => page.evaluate(edgeFade(SHELF, "top"))).not.toBe("0px");
    await expect.poll(() => page.evaluate(edgeFade(SHELF, "bottom"))).toBe("0px");

    const shelved = page.getByRole("listitem", { name: "Template One", exact: true });
    await expect(page.getByRole("textbox", { name: "Text of Template One" })).toHaveCount(0);
    await shelved.getByRole("button", { name: "Show all the text" }).click();
    await shelved.getByLabel("Text of Template One").click();
    await expect(focusedNode(page, "One")).toBeVisible();
  });
});
