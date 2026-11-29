import { expect, type Locator, type Page } from "@playwright/test";
import { isPhone, nodeItem, startDrag } from "./template-actions";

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
      await dropOn(page, page.getByText("Drag a Template here to start a Story."));
      await expect(page).toHaveURL(/\/stories\/.+/, { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  }
  await expect(page).toHaveURL(/\/stories\/.+/);
  await expect(page.getByRole("textbox", { name: `Name of ${templateName}`, exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

/** Follows the target while the list scrolls, then releases on it. */
export async function dropOn(page: Page, target: Locator): Promise<void> {
  let lastY = Number.NaN;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const into = await target.boundingBox();
    if (into === null) throw new Error("drop target is not visible");
    const centerY = into.y + into.height / 2;
    await page.mouse.move(into.x + into.width / 2, centerY, { steps: 10 });
    await page.waitForTimeout(250);
    if (Math.abs(centerY - lastY) < 2) break;
    lastY = centerY;
  }
  await page.mouse.up();
}

/** Adds a leaf under the parent node and names it. */
export async function addLeaf(page: Page, parentName: string, childName: string): Promise<void> {
  const parent = nodeItem(page, parentName);
  await parent.getByRole("button", { name: `Add a leaf under ${parentName}`, exact: true }).first().click();
  const nameBox = parent.getByRole("textbox", { name: "Name of Untitled", exact: true }).last();
  await nameBox.fill(childName);
  await nameBox.blur();
  await expect(page.getByRole("textbox", { name: `Name of ${childName}`, exact: true })).toBeVisible();
}

/** Opens the details of the node named within the scope. */
export async function openNode(scope: Page | Locator, name: string): Promise<void> {
  const toggle = scope.getByRole("button", { name: `Details of ${name}`, exact: true }).first();
  // A drag swallows clicks briefly after release; press like a hand.
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click({ delay: 150 });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

/** Closes every open node's details, so the tree fits the screen. */
export async function closeAllDetails(page: Page): Promise<void> {
  const open = page.getByRole("button", { name: /^Details of /, expanded: true });
  while ((await open.count()) > 0) await open.first().click();
}

/** Returns the text box of the named node within the scope. */
export function textOf(scope: Page | Locator, name: string): Locator {
  return scope.getByRole("textbox", { name: `Text of ${name}`, exact: true }).first();
}

/** Types into the end of a node's text, key by key. */
export async function typeInto(scope: Page | Locator, name: string, text: string): Promise<void> {
  await openNode(scope, name);
  const box = textOf(scope, name);
  await box.click();
  await box.press("Control+End");
  await box.pressSequentially(text, { delay: 40 });
}

/** Returns the word count shown on the named node within the scope. */
export function countOf(scope: Page | Locator, name: string): Locator {
  return nodeItem(scope, name).first().getByText(/\bwords?\b/).first();
}

/** Deletes a node through its details and confirms. */
export async function deleteNode(page: Page, name: string): Promise<void> {
  await openNode(page, name);
  await page.getByRole("button", { name: `Delete ${name}`, exact: true }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText(name);
  await confirmation.getByRole("button", { name: "Delete" }).click();
}

/** Sets a node's word weight. */
export async function setWeight(page: Page, name: string, weight: number): Promise<void> {
  await openNode(page, name);
  const box = page.getByRole("textbox", { name: `Word weight of ${name}`, exact: true });
  await box.fill(String(weight));
  await box.blur();
  await expect(box).toHaveValue(String(weight));
}

/** Sets the Story's word limit from its root's details. */
export async function setStoryLimit(page: Page, rootName: string, limit: number): Promise<void> {
  await openNode(page, rootName);
  const box = page.getByRole("textbox", { name: "Word limit", exact: true });
  await box.fill(String(limit));
  await box.blur();
}
