import { expect, type Locator, type Page } from "@playwright/test";
import { finishDrag, focusedNode, isPhone, nodeItem, startDrag } from "./template-actions";

/** Returns distinct words joined by spaces. */
export function words(count: number, prefix = "word"): string {
  return Array.from({ length: count }, (_unused, index) => `${prefix}${index + 1}`).join(" ");
}

/** Counts the words in a piece of text. */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Creates an empty Story from the Stories page and opens it. */
export async function makeStory(page: Page, name: string): Promise<void> {
  await page.goto("/stories");
  await page.getByRole("textbox", { name: "New Story name" }).fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/stories\/.+/);
  await expect(page.getByRole("textbox", { name: `Name of ${name}`, exact: true })).toBeVisible({ timeout: 15_000 });
}

/** Starts a Story from a Template; a phone taps instead of dragging. */
export async function startStoryFromTemplate(page: Page, templateName: string): Promise<void> {
  await page.goto("/templates");
  const row = page.getByRole("list", { name: "Templates" }).getByRole("listitem").filter({ hasText: templateName });
  await expect(row).toBeVisible();
  if (isPhone(page)) {
    await row.getByRole("button", { name: "Start a Story" }).click();
  } else {
    // A drag pressed while the list loads may not start.
    await expect(async () => {
      await startDrag(page, row.getByRole("button", { name: `Drag ${templateName}`, exact: true }));
      await finishDrag(page, page.getByText("Drag a Template here to start a Story."));
      await expect(page).toHaveURL(/\/stories\/.+/, { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  }
  await expect(page).toHaveURL(/\/stories\/.+/);
  await expect(page.getByRole("textbox", { name: `Name of ${templateName}`, exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

/** Adds a leaf under the node in focus and names it. */
export async function addLeaf(page: Page, parentName: string, childName: string): Promise<void> {
  await page.getByRole("button", { name: `Add a leaf under ${parentName}`, exact: true }).click();
  const nameBox = page.getByRole("textbox", { name: "Name of Untitled", exact: true }).last();
  await nameBox.fill(childName);
  await nameBox.blur();
  await expect(page.getByRole("textbox", { name: `Name of ${childName}`, exact: true })).toBeVisible();
}

/** Returns the text box of the named node on the screen. */
export function textOf(page: Page, name: string): Locator {
  return page.getByRole("textbox", { name: `Text of ${name}`, exact: true }).first();
}

/** Types into the end of a node's text, key by key. */
export async function typeInto(page: Page, name: string, text: string): Promise<void> {
  const box = textOf(page, name);
  await box.click();
  await box.press("Control+End");
  await box.pressSequentially(text, { delay: 40 });
}

/** Returns the named node on the screen: in focus, or a card. */
export function nodeOnScreen(page: Page, name: string): Locator {
  return focusedNode(page, name).or(nodeItem(page, name)).first();
}

/** Returns the word count shown on the named node. */
export function countOf(page: Page, name: string): Locator {
  return nodeOnScreen(page, name).getByText(/\bwords?\b/).first();
}

/** Drags a listed node to the bin and confirms. */
export async function deleteNode(page: Page, name: string): Promise<void> {
  await startDrag(page, page.getByRole("button", { name: `Drag ${name}`, exact: true }));
  const bin = page.getByLabel("Bin", { exact: true });
  await expect(bin).toBeVisible();
  await finishDrag(page, bin);
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText(name);
  // A drag swallows clicks briefly after release; press like a hand.
  await confirmation.getByRole("button", { name: "Delete" }).click({ delay: 150 });
  await expect(nodeItem(page, name)).toHaveCount(0);
}

/** Sets the Story's word limit on its root, which is in focus. */
export async function setStoryLimit(page: Page, limit: number): Promise<void> {
  const box = page.getByRole("textbox", { name: "Word limit", exact: true });
  await box.fill(String(limit));
  await box.blur();
}
