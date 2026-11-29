import { expect, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { writeText } from "./file-actions";
import { addLeaf, makeStory } from "./story-actions";
import { finishDrag, isPhone, makeTemplate, namesUnder, openDetails, startDrag, waitForSaved } from "./template-actions";

/** Makes a Story with one leaf that holds three words. */
async function makeShortStory(page: Page, name: string): Promise<void> {
  await makeStory(page, name);
  await addLeaf(page, name, "Scene");
  await writeText(page, "Scene", "One two three");
  await waitForSaved(page);
}

/** Archives a Story with the button on its row in Stories. */
async function archiveByButton(page: Page, name: string): Promise<void> {
  await page.goto("/stories");
  const row = page.getByRole("list", { name: "Stories" }).getByRole("listitem").filter({ hasText: name });
  await row.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("list", { name: "Stories" }).getByRole("link", { name, exact: true })).toHaveCount(0);
}

test("UC-33 Search Templates", async ({ page }) => {
  await signUpAndVerify(page, "uc33");
  await makeTemplate(page, "Hero's Journey");
  await makeTemplate(page, "Three Acts");
  // Node text mentions hero, which search must ignore.
  await openDetails(page, "Three Acts");
  await page.getByRole("textbox", { name: "Text of Three Acts" }).fill("A hero rises");
  await waitForSaved(page);

  await page.goto("/templates");
  const templates = page.getByRole("list", { name: "Templates" });
  const search = page.getByRole("searchbox", { name: "Search Templates" });
  await search.fill("hero");
  await expect(templates.getByRole("link", { name: "Hero's Journey" })).toBeVisible();
  await expect(templates.getByRole("link", { name: "Three Acts" })).toHaveCount(0);
  await search.fill("");
  await expect(templates.getByRole("link", { name: "Hero's Journey" })).toBeVisible();
  await expect(templates.getByRole("link", { name: "Three Acts" })).toBeVisible();
});

test("UC-34 Search Stories", async ({ page }) => {
  await signUpAndVerify(page, "uc34");
  await makeStory(page, "Moonrise");
  await makeStory(page, "Sunset");
  await makeStory(page, "Moonfall");
  await archiveByButton(page, "Moonfall");
  await makeTemplate(page, "Moon Map");

  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories" });
  await expect(stories.getByRole("link", { name: "Sunset" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search Stories" }).fill("moon");
  await expect(stories.getByRole("link", { name: "Moonrise" })).toBeVisible();
  await expect(stories.getByRole("link", { name: "Sunset" })).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Moonfall")).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Moon Map")).toHaveCount(0);
  await expect(stories.getByRole("link")).toHaveCount(1);
});

test("UC-35 Archive a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc35");
  await makeShortStory(page, "Old Draft");
  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories" });
  await expect(stories.getByRole("listitem").filter({ hasText: "Old Draft" })).toContainText("3 words");

  if (isPhone(page)) {
    await stories.getByRole("listitem").filter({ hasText: "Old Draft" }).getByRole("button", { name: "Archive" }).click();
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Old Draft" }));
    await finishDrag(page, page.getByRole("complementary").getByRole("link", { name: "Archive" }));
  }
  await expect(stories.getByRole("link", { name: "Old Draft" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expect(stories.getByRole("link", { name: "Old Draft" })).toHaveCount(0);

  await page.goto("/archive");
  const archived = page.getByRole("list", { name: "Archive" }).getByRole("listitem").filter({ hasText: "Old Draft" });
  await expect(archived).toContainText("3 words");
});

test("UC-36 Restore a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc36");
  await makeShortStory(page, "Shelved");
  await makeStory(page, "Other Shelf");
  await archiveByButton(page, "Shelved");
  await archiveByButton(page, "Other Shelf");

  await page.goto("/archive");
  const archive = page.getByRole("list", { name: "Archive" });
  await page.getByRole("searchbox", { name: "Search Archive" }).fill("shelved");
  await expect(archive.getByRole("link", { name: "Other Shelf" })).toHaveCount(0);
  await archive.getByRole("listitem").filter({ hasText: "Shelved" }).getByRole("button", { name: "Restore" }).click();
  await expect(archive.getByRole("link", { name: "Shelved" })).toHaveCount(0);

  await page.goto("/stories");
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Shelved", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Shelved", exact: true })).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Shelved")).toEqual(["Scene"]);
  await openDetails(page, "Scene");
  await expect(page.getByRole("textbox", { name: "Text of Scene", exact: true })).toHaveValue("One two three");
});
