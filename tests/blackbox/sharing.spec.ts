import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { importFile, writeText } from "./file-actions";
import {
  expectNoLongerShared,
  openAsAnyone,
  openShareDialog,
  publishStory,
  setPenName,
  shareButton,
  shareTemplate,
  useOwnReadAddress,
} from "./sharing-actions";
import { addLeaf, deleteTree, makeStory, moveStory, setStoryLimit, words } from "./story-actions";
import { addBranch, goBack, makeTemplate, namesUnder, openNode, openTree, setWeight, waitForSaved } from "./template-actions";

const penName = "Quill Penhand";

/** Signs up a Writer with a Pen name. */
async function penWriter(page: Page, label: string): Promise<string> {
  const address = await signUpAndVerify(page, label);
  await useOwnReadAddress(page);
  await setPenName(page, penName);
  return address;
}

/** Makes a Story with two leaves that hold text, then publishes it. */
async function publishTwoLeafStory(page: Page, name: string): Promise<string> {
  await makeStory(page, name);
  await addLeaf(page, name, "One");
  await addLeaf(page, name, "Two");
  await writeText(page, "One", `${name} first words`);
  await writeText(page, "Two", `${name} second words`);
  return publishStory(page);
}

/** Makes Atlas: a root note and two branches with notes and weights. */
async function buildAtlas(page: Page): Promise<void> {
  await makeTemplate(page, "Atlas");
  await writeText(page, "Atlas", "Atlas root note");
  await addBranch(page, "Atlas", "North");
  await addBranch(page, "Atlas", "South");
  await writeText(page, "North", "North note");
  await writeText(page, "South", "South note");
  await setWeight(page, "North", 40);
  await setWeight(page, "South", 60);
  await waitForSaved(page);
}

/** Signs up a second Writer, who copies the shared Atlas. */
async function copyAsSecondWriter(browser: Browser, link: string): Promise<Page> {
  const second = await (await browser.newContext()).newPage();
  await signUpAndVerify(second, "second");
  await useOwnReadAddress(second);
  await second.goto(link);
  await second.getByRole("button", { name: "Copy to my Templates", exact: true }).click();
  await second.goto("/templates");
  await expect(second.getByRole("list", { name: "Templates", exact: true }).getByRole("link", { name: "Atlas" })).toBeVisible();
  return second;
}

test("UC-58 Set a Pen name", async ({ page }) => {
  await signUpAndVerify(page, "uc58");
  await page.goto("/account");
  const field = page.getByRole("textbox", { name: "Pen name", exact: true });
  const save = page.getByRole("button", { name: "Save", exact: true });

  await field.fill("");
  await save.click();
  await expect(page.getByRole("alert")).not.toBeEmpty();
  await page.reload();
  await expect(field).toHaveValue("");

  await field.fill("x".repeat(41));
  await save.click();
  await expect(page.getByRole("alert")).not.toBeEmpty();
  await page.reload();
  await expect(field).toHaveValue("");

  await field.fill("Short Name");
  await save.click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(field).toHaveValue("Short Name");
});

test("UC-59 Publishing needs a Pen name", async ({ page }) => {
  await signUpAndVerify(page, "uc59");
  await makeStory(page, "Draft");
  await addLeaf(page, "Draft", "Scene");
  await writeText(page, "Scene", "Some words");
  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Act");
  for (const [listName, name] of [
    ["Stories", "Draft"],
    ["Templates", "Frame"],
  ] as const) {
    await page.goto(`/${listName.toLowerCase()}`);
    await openTree(page, listName, name);
    await waitForSaved(page);
    const dialog = await openShareDialog(page);
    await expect(dialog).toContainText(/Pen name/);
    await expect(dialog.getByRole("link", { name: /Account/ })).toHaveAttribute("href", "/account");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(shareButton(page)).toHaveText(listName === "Stories" ? "Publish" : "Share");
  }
  await page.goto("/account");
  await expect(page.getByRole("list", { name: "Share links" })).toHaveCount(0);
});

test("UC-60 Publish a Story", async ({ page, browser }) => {
  const address = await penWriter(page, "uc60");
  await makeStory(page, "Voyage");
  await setStoryLimit(page, 500);
  await addLeaf(page, "Voyage", "Harbor");
  await addLeaf(page, "Voyage", "Dusk");
  await writeText(page, "Dusk", "Dusk leaf words");
  await page.getByRole("checkbox", { name: "Done: Dusk" }).check();
  await openNode(page, "Harbor");
  await addLeaf(page, "Harbor", "Dawn");
  await writeText(page, "Harbor", "Harbor secret note");
  await writeText(page, "Dawn", "Dawn leaf words");
  await goBack(page, "Voyage");
  await waitForSaved(page);

  const dialog = await openShareDialog(page);
  await expect(dialog).toContainText(penName);
  await expect(dialog).toContainText("You keep all rights to your work.");
  await expect(dialog).toContainText("0 of 3 Share links used.");
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  const link = await dialog.getByRole("textbox", { name: "Share link", exact: true }).inputValue();
  await expect(dialog.getByRole("button", { name: "Copy link", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(shareButton(page)).toHaveText("Published");

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const story = reader.getByRole("main");
  await expect(story.getByRole("heading", { level: 1 })).toHaveText("Voyage");
  await expect(story).toContainText(`by ${penName}`);
  for (const heading of ["Harbor", "Dawn", "Dusk"]) {
    await expect(story.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await expect(story).toContainText("Dawn leaf words");
  await expect(story).toContainText("Dusk leaf words");
  const pageText = await reader.locator("body").innerText();
  expect(pageText).not.toContain("Harbor secret note");
  expect(pageText).not.toContain("500");
  expect(pageText).not.toMatch(/\d+\s*(\/\s*\d+\s*)?words?\b/i);
  expect(pageText).not.toContain(address);
  await expect(reader.getByRole("checkbox")).toHaveCount(0);
});

test("UC-61 Publish without headings", async ({ page, browser }) => {
  await penWriter(page, "uc61");
  const link = await publishTwoLeafStory(page, "Plain");
  const dialog = await openShareDialog(page);
  await dialog.getByRole("checkbox", { name: "Show names as headings" }).uncheck();
  await expect(dialog.getByRole("checkbox", { name: "Show names as headings" })).not.toBeChecked();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const story = reader.getByRole("main");
  await expect(story).toContainText("Plain first words");
  await expect(story).toContainText("Plain second words");
  await expect(story.getByRole("heading", { name: "One", exact: true })).toHaveCount(0);
  await expect(story.getByRole("heading", { name: "Two", exact: true })).toHaveCount(0);
  await reader.getByRole("button", { name: "Contents", exact: true }).click();
  const contents = reader.getByRole("navigation", { name: "Shared page" }).getByRole("listitem");
  await expect(contents).toHaveText(["Part 1", "Part 2"]);
});

test("UC-62 Republish a changed Story", async ({ page, browser }) => {
  await penWriter(page, "uc62");
  const link = await publishTwoLeafStory(page, "Draft");
  await writeText(page, "One", "Brand new words");
  await waitForSaved(page);
  await expect(shareButton(page)).toHaveText("Published, changed");

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  await expect(reader.getByRole("main")).toContainText("Draft first words");
  await expect(reader.getByRole("main")).not.toContainText("Brand new words");

  const dialog = await openShareDialog(page);
  await expect(dialog).toContainText("Changed since published.");
  await dialog.getByRole("button", { name: "Republish", exact: true }).click();
  await expect(dialog).not.toContainText("Changed since published.");
  await reader.reload();
  await expect(reader.getByRole("main")).toContainText("Brand new words");
  await expect(reader.getByRole("main")).not.toContainText("Draft first words");
});

test("UC-63 Unpublish a Story", async ({ page, browser }) => {
  await penWriter(page, "uc63");
  const link = await publishTwoLeafStory(page, "Gone");
  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(shareButton(page)).toHaveText("Publish");

  const reader = await openAsAnyone(browser);
  await expectNoLongerShared(reader, link);
  await expect(reader.getByText(/Gone|first words|second words/)).toHaveCount(0);

  await page.keyboard.press("Escape");
  const again = await publishStory(page);
  expect(again).not.toBe(link);
});

/** Returns several paragraphs, more than a screen of text. */
function longText(label: string): string {
  return Array.from({ length: 12 }, (_unused, index) => words(60, `${label}p${index}w`)).join("\n\n");
}

/** Returns the start of each paragraph on the screen. */
async function shownParagraphs(reader: Page): Promise<string[]> {
  const screenHeight = await reader.evaluate<number>("window.innerHeight");
  return reader.getByRole("paragraph").evaluateAll(
    (elements, height) =>
      elements
        .filter((element) => {
          const box = element.getBoundingClientRect();
          const isOnScreen = box.bottom > 0 && box.top < height;
          return isOnScreen;
        })
        .map((element) => (element.textContent ?? "").slice(0, 12)),
    screenHeight,
  );
}

/** Returns where an element sits; fails when it is not shown. */
async function boxOf(target: Locator): Promise<{ y: number; height: number }> {
  const box = await target.boundingBox({ timeout: 300 });
  if (box === null) throw new Error(`${String(target)} is not shown on the page`);
  return box;
}

test("UC-64 Read a long Story", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await penWriter(page, "uc64");
  const books = ["Book 1", "Book 2", "Book 3", "Book 4", "Book 5", "Book 6"];
  // Six long branches are quicker to import than to type.
  const markdown = books.map((book, index) => `## ${book}\n\n### Chapter ${index + 1}\n\n${longText(`b${index + 1}`)}`);
  await page.goto("/stories");
  await importFile(page, "Epic.md", "text/markdown", `# Epic\n\n${markdown.join("\n\n")}\n`);
  await openTree(page, "Stories", "Epic");
  expect(await namesUnder(page, "Epic")).toEqual(books);
  const link = await publishStory(page);

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const topBar = reader.getByRole("navigation", { name: "Shared page" });
  const percentage = topBar.getByText(/^\d+%$/);
  const startPercent = Number.parseInt(await percentage.innerText(), 10);
  // Scroll as a reader does, until the fourth branch fills the screen.
  const fourth = reader.getByRole("heading", { name: "Book 4", exact: true });
  await expect(async () => {
    await reader.mouse.wheel(0, 400);
    await reader.waitForTimeout(100);
    expect((await boxOf(fourth)).y).toBeLessThan(-200);
  }).toPass({ timeout: 60_000 });
  await expect(topBar).toBeInViewport();
  await expect.poll(async () => Number.parseInt(await percentage.innerText(), 10)).toBeGreaterThan(startPercent);
  const readPercent = await percentage.innerText();

  await reader.reload();
  await expect(percentage).toHaveText(readPercent);
  await expect.poll(async () => shownParagraphs(reader)).toEqual(expect.arrayContaining([expect.stringMatching(/^b4p/)]));
  expect(await shownParagraphs(reader)).toEqual(expect.not.arrayContaining([expect.stringMatching(/^b[1-3]p/)]));

  await topBar.getByRole("button", { name: "Contents", exact: true }).click();
  const contents = topBar.getByRole("listitem");
  await expect(contents).toHaveText(books);
  await expect(topBar.getByRole("link", { name: "Book 4", exact: true })).toHaveAttribute("aria-current", /.+/);
  await topBar.getByRole("link", { name: "Book 6", exact: true }).click();
  await topBar.getByRole("button", { name: "Contents", exact: true }).click();
  const last = reader.getByRole("heading", { name: "Book 6", exact: true });
  await expect(async () => {
    const bar = await boxOf(topBar);
    const barBottom = bar.y + bar.height;
    const headingTop = (await boxOf(last)).y;
    expect(headingTop).toBeGreaterThanOrEqual(barBottom - 2);
    expect(headingTop).toBeLessThan(barBottom + 80);
  }).toPass();

  await reader.mouse.wheel(0, 100_000);
  await expect(percentage).toHaveText("100%");
});

test("UC-65 Share a Template", async ({ page, browser }) => {
  await penWriter(page, "uc65");
  await buildAtlas(page);
  const link = await shareTemplate(page);

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const shared = reader.getByRole("main");
  await expect(shared.getByRole("heading", { level: 1 })).toHaveText("Atlas");
  await expect(shared).toContainText(`A Template by ${penName}`);
  await expect(shared).toContainText("Atlas root note");
  const branches = shared.getByRole("list", { name: "Branches of Atlas" }).getByRole("listitem");
  await expect(branches.filter({ hasText: "North" })).toContainText(/North note[\s\S]*40%|40%[\s\S]*North note/);
  await expect(branches.filter({ hasText: "South" })).toContainText(/South note[\s\S]*60%|60%[\s\S]*South note/);
  await expect(shared.getByRole("link", { name: "Sign up to copy" })).toBeVisible();

  await writeText(page, "North", "North changed note");
  await waitForSaved(page);
  await reader.reload();
  await expect(shared).toContainText("North changed note");
});

test("UC-66 Copy a shared Template", async ({ page, browser }) => {
  await penWriter(page, "uc66");
  await buildAtlas(page);
  const link = await shareTemplate(page);

  const second = await copyAsSecondWriter(browser, link);
  await openTree(second, "Templates", "Atlas");
  expect(await namesUnder(second, "Atlas")).toEqual(["North", "South"]);
  await expect(second.getByRole("textbox", { name: "Text of Atlas" })).toHaveValue("Atlas root note");
  await expect(second.getByRole("textbox", { name: "Text of North" })).toHaveValue("North note");
  await expect(second.getByRole("textbox", { name: "Text of South" })).toHaveValue("South note");
  for (const [branch, weight] of [
    ["North", "40"],
    ["South", "60"],
  ] as const) {
    await openNode(second, branch);
    await expect(second.getByRole("textbox", { name: `Word weight of ${branch}` })).toHaveValue(weight);
    await goBack(second, "Atlas");
  }
  await openNode(second, "North");
  const name = second.getByRole("textbox", { name: "Name of North", exact: true });
  await name.fill("North renamed");
  await name.blur();
  await waitForSaved(second);

  await page.goto("/templates");
  await openTree(page, "Templates", "Atlas");
  expect(await namesUnder(page, "Atlas")).toEqual(["North", "South"]);
});

test("UC-67 Stop sharing a Template", async ({ page, browser }) => {
  await penWriter(page, "uc67");
  await buildAtlas(page);
  const link = await shareTemplate(page);
  const second = await copyAsSecondWriter(browser, link);

  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: "Stop sharing", exact: true }).click();
  await expect(shareButton(page)).toHaveText("Share");
  const reader = await openAsAnyone(browser);
  await expectNoLongerShared(reader, link);

  await second.goto("/templates");
  await expect(second.getByRole("list", { name: "Templates", exact: true }).getByRole("link", { name: "Atlas" })).toBeVisible();
});

test("UC-68 The Share link cap", async ({ page }) => {
  test.setTimeout(180_000);
  await penWriter(page, "uc68");
  await publishTwoLeafStory(page, "First");
  await publishTwoLeafStory(page, "Second");
  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Act");
  await shareTemplate(page);
  await makeStory(page, "Fourth");
  await addLeaf(page, "Fourth", "Scene");
  await writeText(page, "Scene", "Fourth words");
  await waitForSaved(page);

  const dialog = await openShareDialog(page);
  await expect(dialog.getByRole("heading", { name: "No Share links left" })).toBeVisible();
  for (const name of ["First", "Second", "Frame"]) await expect(dialog).toContainText(name);
  await expect(dialog.getByRole("link", { name: /Account/ })).toHaveAttribute("href", "/account");
  await expect(dialog.getByRole("link", { name: "Upgrade" }).or(dialog.getByRole("button", { name: "Upgrade" }))).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(shareButton(page)).toHaveText("Publish");
  await page.goto("/account");
  await expect(page.getByText("3 of 3 Share links used.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Share links" }).getByRole("listitem")).toHaveCount(3);
});

test("UC-69 Share links on the Account page", async ({ page, browser }) => {
  await penWriter(page, "uc69");
  const storyLink = await publishTwoLeafStory(page, "Tale");
  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Act");
  const templateLink = await shareTemplate(page);

  await page.goto("/account");
  await expect(page.getByText("2 of 3 Share links used.")).toBeVisible();
  const items = page.getByRole("list", { name: "Share links" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  const date = /[A-Z][a-z]+ \d{1,2}, \d{4}/;
  const story = items.filter({ hasText: "Tale" });
  const template = items.filter({ hasText: "Frame" });
  await expect(story.getByRole("link", { name: "Tale" })).toHaveAttribute("href", new URL(storyLink).pathname);
  await expect(story).toContainText(/Story/);
  await expect(story).toContainText(date);
  await expect(template.getByRole("link", { name: "Frame" })).toHaveAttribute("href", new URL(templateLink).pathname);
  await expect(template).toContainText(/Template/);
  await expect(template).toContainText(date);

  await story.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("Frame");
  const reader = await openAsAnyone(browser);
  await expectNoLongerShared(reader, storyLink);
});

test("UC-70 Archive keeps a Share link; delete ends it", async ({ page, browser }) => {
  await penWriter(page, "uc70");
  const archivedLink = await publishTwoLeafStory(page, "Kept");
  const deletedLink = await publishTwoLeafStory(page, "Lost");

  await moveStory(page, "Kept", "Archive");
  const reader = await openAsAnyone(browser);
  await reader.goto(archivedLink);
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("Kept");
  await expect(reader.getByRole("main")).toContainText("Kept first words");

  await page.goto("/stories");
  await deleteTree(page, "Lost");
  await expect(page.getByRole("list", { name: "Stories", exact: true }).getByRole("link", { name: "Lost" })).toHaveCount(0);
  await expectNoLongerShared(reader, deletedLink);
});

test("UC-71 Shared pages stay out of search", async ({ page, request }) => {
  await penWriter(page, "uc71");
  const link = await publishTwoLeafStory(page, "Hidden");
  const crawler = { headers: { "cf-connecting-ip": `10.71.${Math.floor(Math.random() * 250)}.1` } };

  const shared = await request.get(new URL(link).pathname, crawler);
  expect(shared.status()).toBe(200);
  expect(await shared.text()).toContain('<meta name="robots" content="noindex">');
  expect(shared.headers()["cache-control"]).toContain("no-store");

  const sitemap = await request.get("/sitemap.xml", crawler);
  const sitemapText = await sitemap.text();
  expect(sitemapText).not.toContain("/read/");
  expect(sitemapText).not.toContain(new URL(link).pathname);

  const never = await request.get("/read/neverMadeLink0000000", crawler);
  expect(never.status()).toBe(404);
  expect(await never.text()).toContain('<meta name="robots" content="noindex">');
});
