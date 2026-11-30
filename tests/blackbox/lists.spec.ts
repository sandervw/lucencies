import { expect, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { expectWordTotal } from "./billing-actions";
import { writeText } from "./file-actions";
import { addLeaf, makeStory, pressArchiveIcon } from "./story-actions";
import { makeTemplate, namesUnder, openTree, waitForSaved } from "./template-actions";

/** Makes a Story with one leaf that holds three words. */
async function makeShortStory(page: Page, name: string): Promise<void> {
  await makeStory(page, name);
  await addLeaf(page, name, "Scene");
  await writeText(page, "Scene", "One two three");
  await waitForSaved(page);
}

test("UC-33 Search", async ({ page }) => {
  await signUpAndVerify(page, "uc33");
  await makeTemplate(page, "Hero's Journey");
  await makeTemplate(page, "Three Acts");
  // Node text mentions hero, which search must ignore.
  await writeText(page, "Three Acts", "A hero rises");
  await waitForSaved(page);
  await makeStory(page, "Hero Notes");

  await page.goto("/stories");
  await page.getByRole("searchbox", { name: "Search", exact: true }).fill("hero");
  const results = page.getByRole("list", { name: "Search results", exact: true });
  await expect(results.getByRole("link", { name: "Hero's Journey", exact: true })).toBeVisible();
  await expect(results.getByRole("link", { name: "Hero Notes", exact: true })).toBeVisible();
  await expect(results.getByRole("link")).toHaveCount(2);

  await results.getByRole("link", { name: "Hero's Journey", exact: true }).click();
  await expect(page).toHaveURL(/\/templates\/.+/);
  await expect(page.getByRole("textbox", { name: "Name of Hero's Journey", exact: true })).toBeVisible({
    timeout: 15_000,
  });
});

test("UC-34 Search the Archive", async ({ page }) => {
  await signUpAndVerify(page, "uc34");
  await makeStory(page, "Moonfall");
  await pressArchiveIcon(page, "Archive");
  await makeStory(page, "Sunset");

  await page.goto("/stories");
  await page.getByRole("searchbox", { name: "Search", exact: true }).fill("moonf");
  const results = page.getByRole("list", { name: "Search results", exact: true });
  await expect(results.getByRole("link")).toHaveCount(1);
  await results.getByRole("link", { name: "Moonfall", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Name of Moonfall", exact: true })).toBeVisible({ timeout: 15_000 });
});

test("UC-35 Archive a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc35");
  await makeShortStory(page, "Old Draft");
  await expectWordTotal(page, 3);
  await page.goto("/stories");
  await openTree(page, "Stories", "Old Draft");
  await pressArchiveIcon(page, "Archive");
  const stories = page.getByRole("list", { name: "Stories", exact: true });
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expect(stories.getByRole("link", { name: "Old Draft" })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expect(stories.getByRole("link", { name: "Old Draft" })).toHaveCount(0);
  await page.goto("/archive");
  const archive = page.getByRole("list", { name: "Archive", exact: true });
  await expect(archive.getByRole("link", { name: "Old Draft", exact: true })).toBeVisible();
  await expectWordTotal(page, 3);
});

test("UC-36 Restore a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc36");
  await makeShortStory(page, "Shelved");
  await pressArchiveIcon(page, "Archive");

  await page.goto("/archive");
  await openTree(page, "Archive", "Shelved");
  await pressArchiveIcon(page, "Restore");
  await page.goto("/archive");
  await expect(page.getByRole("heading", { name: "Archive" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Archive", exact: true }).getByRole("link")).toHaveCount(0);

  await page.goto("/stories");
  await openTree(page, "Stories", "Shelved");
  expect(await namesUnder(page, "Shelved")).toEqual(["Scene"]);
  await expect(page.getByRole("textbox", { name: "Text of Scene", exact: true })).toHaveValue("One two three");
});
