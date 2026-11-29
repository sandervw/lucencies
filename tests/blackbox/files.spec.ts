import { expect, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import {
  buildSampleStory,
  buildSampleTemplate,
  downloadFrom,
  filledLines,
  importFile,
  sampleStory,
} from "./file-actions";
import { makeTemplate, namesUnder, nodeItem, openDetails } from "./template-actions";

/** Opens the listed copy that is not at the given path. */
async function openOtherCopy(page: Page, listName: string, name: string, originalPath: string): Promise<void> {
  const links = page.getByRole("list", { name: listName }).getByRole("link", { name, exact: true });
  await expect(links).toHaveCount(2);
  const paths = await links.evaluateAll((elements) => elements.map((element) => element.getAttribute("href")));
  const copyPath = paths.find((path) => path !== originalPath);
  expect(copyPath).toBeTruthy();
  await page.goto(copyPath!);
}

/** Expects a node's text box to hold the text. */
async function expectText(page: Page, name: string, text: string): Promise<void> {
  await openDetails(page, name);
  await expect(page.getByRole("textbox", { name: `Text of ${name}`, exact: true })).toHaveValue(text);
}

test("UC-37 Export a Story with headings", async ({ page }) => {
  await signUpAndVerify(page, "uc37");
  await buildSampleStory(page);
  const file = await downloadFrom(page, "Export with headings");
  expect(file.name).toBe("Tale.md");
  expect(filledLines(file.text)).toEqual([
    "# Tale",
    sampleStory.rootText,
    "## Part",
    sampleStory.branchText,
    "### Scene",
    sampleStory.sceneText,
    "## Ending",
    sampleStory.endingText,
  ]);
});

test("UC-38 Export a Story as text only", async ({ page }) => {
  await signUpAndVerify(page, "uc38");
  await buildSampleStory(page);
  const file = await downloadFrom(page, "Export text only");
  expect(file.name).toBe("Tale.md");
  expect(filledLines(file.text)).toEqual([sampleStory.sceneText, sampleStory.endingText]);
});

test("UC-39 Import a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc39");
  await buildSampleStory(page);
  const originalPath = new URL(page.url()).pathname;
  const file = await downloadFrom(page, "Export with headings");

  await page.goto("/stories");
  await importFile(page, file.name, "text/markdown", file.text);
  await openOtherCopy(page, "Stories", "Tale", originalPath);
  await expect(page.getByRole("textbox", { name: "Name of Tale", exact: true })).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Tale")).toEqual(["Part", "Scene", "Ending"]);
  await expect(nodeItem(nodeItem(page, "Part"), "Scene")).toBeVisible();
  await expectText(page, "Tale", sampleStory.rootText);
  await expectText(page, "Part", sampleStory.branchText);
  await expectText(page, "Scene", sampleStory.sceneText);
  await expectText(page, "Ending", sampleStory.endingText);
});

test("UC-40 Import plain text", async ({ page }) => {
  await signUpAndVerify(page, "uc40");
  const words = "Plain words without any heading.\n\nA second paragraph of plain words.";
  await page.goto("/stories");
  await importFile(page, "Loose Notes.md", "text/markdown", words);
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Loose Notes", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Loose Notes", exact: true })).toBeVisible({ timeout: 15_000 });
  const leaves = page.getByRole("checkbox", { name: /^Done: / });
  await expect(leaves).toHaveCount(1);
  const leafName = ((await leaves.getAttribute("aria-label")) ?? "").replace(/^Done: /, "");
  await openDetails(page, leafName);
  const leafText = await page.getByRole("textbox", { name: `Text of ${leafName}`, exact: true }).inputValue();
  expect(leafText.trim()).toBe(words);
});

test("UC-41 Export a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc41");
  await buildSampleTemplate(page);
  const file = await downloadFrom(page, "Export");
  expect(file.name).toBe("Outline.json");
  expect(JSON.parse(file.text)).toMatchObject({ root: { name: "Outline" } });
});

test("UC-42 Import a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc42");
  await buildSampleTemplate(page);
  const originalPath = new URL(page.url()).pathname;
  const file = await downloadFrom(page, "Export");

  await page.goto("/templates");
  await importFile(page, file.name, "application/json", file.text);
  await openOtherCopy(page, "Templates", "Outline", originalPath);
  await expect(page.getByRole("textbox", { name: "Name of Outline", exact: true })).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Outline")).toEqual(["Act One", "Beat", "Act Two"]);
  await expect(nodeItem(nodeItem(page, "Act One"), "Beat")).toBeVisible();
  await expectText(page, "Act One", "Setup notes");
  await expectText(page, "Beat", "Beat notes");
  await expect(page.getByRole("textbox", { name: "Word weight of Act One", exact: true })).toHaveValue("40");
  await openDetails(page, "Act Two");
  await expect(page.getByRole("textbox", { name: "Word weight of Act Two", exact: true })).toHaveValue("60");
});

test("UC-43 Refuse a bad file", async ({ page }) => {
  await signUpAndVerify(page, "uc43");
  await makeTemplate(page, "Kept");
  await page.goto("/templates");
  const templates = page.getByRole("list", { name: "Templates" }).getByRole("link");
  await expect(templates).toHaveCount(1);

  await importFile(page, "notes.txt", "text/plain", "These are plain notes, not JSON.");
  await expect(page.getByRole("alert")).toContainText(/json/i);
  const sixDeep = { formatVersion: 1, root: nodesDeep(6) };
  await importFile(page, "deep.json", "application/json", JSON.stringify(sixDeep));
  await expect(page.getByRole("alert")).toContainText(/\b(five|5)\b[\s-]*levels?/i);

  await page.reload();
  await expect(templates.filter({ hasText: "Kept" })).toBeVisible();
  await expect(templates).toHaveCount(1);
});

/** Returns a Template file node with a chain of children below it. */
function nodesDeep(levels: number): object {
  const children = levels > 1 ? [nodesDeep(levels - 1)] : [];
  return { name: `Level ${levels}`, text: "", wordWeight: 100, children };
}
