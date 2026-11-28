import { expect, type Locator, type Page } from "@playwright/test";

/** Creates a Template from the Templates page and opens it. */
export async function makeTemplate(page: Page, name: string): Promise<void> {
  await page.goto("/templates");
  await page.getByRole("textbox", { name: "New Template name" }).fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/templates\/.+/);
  const rootName = page.getByRole("textbox", { name: `Name of ${name}`, exact: true });
  await expect(rootName).toBeVisible({ timeout: 15_000 });
}

/** Returns the names of every node under the given node, in order. */
export async function namesUnder(page: Page, name: string): Promise<string[]> {
  const items = nodeItem(page, name).getByRole("listitem");
  return items.evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") ?? ""));
}

/** Reports whether the viewport is a phone, which uses tap controls. */
export function isPhone(page: Page): boolean {
  return (page.viewportSize()?.width ?? 1000) < 600;
}

/** Adds a branch under the parent node and names it. */
export async function addBranch(page: Page, parentName: string, childName: string): Promise<void> {
  await page.getByRole("button", { name: `Add a branch under ${parentName}`, exact: true }).click();
  const nameBox = page.getByRole("textbox", { name: "Name of Untitled", exact: true });
  await nameBox.fill(childName);
  await nameBox.blur();
  await expect(page.getByRole("textbox", { name: `Name of ${childName}`, exact: true })).toBeVisible();
}

/** Returns the tree item for the named node. */
export function nodeItem(page: Page | Locator, name: string): Locator {
  return page.getByRole("listitem", { name, exact: true });
}

/** Opens a node's details if they are closed. */
export async function openDetails(page: Page, name: string): Promise<void> {
  const toggle = page.getByRole("button", { name: `Details of ${name}`, exact: true });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

/** Waits until the editor reports its latest change as saved. */
export async function waitForSaved(page: Page): Promise<void> {
  const status = page.getByRole("main").getByRole("status");
  await expect(status).toHaveText("Saving…", { timeout: 3_000 }).catch(() => undefined);
  await expect(status).toHaveText("Saved");
}

/** Presses on the source and moves the mouse in steps. */
export async function startDrag(page: Page, source: Locator): Promise<void> {
  const from = await source.boundingBox();
  if (from === null) throw new Error("drag source is not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 20, { steps: 8 });
}

/** Moves a started drag onto a point of the target, then releases. */
export async function finishDrag(page: Page, target: Locator, verticalFraction = 0.5): Promise<void> {
  const into = await target.boundingBox();
  if (into === null) throw new Error("drag target is not visible");
  const targetX = into.x + into.width / 2;
  const targetY = into.y + into.height * verticalFraction;
  await page.mouse.move(targetX, targetY, { steps: 15 });
  await page.mouse.move(targetX, targetY + 1, { steps: 2 });
  await page.mouse.up();
}
