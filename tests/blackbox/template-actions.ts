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

/** Returns the names listed under the node in focus, in order. */
export async function namesUnder(page: Page, name: string): Promise<string[]> {
  const list = page.getByRole("list", { name: `Under ${name}`, exact: true });
  await expect(list).toBeAttached();
  const items = list.getByRole("listitem");
  return items.evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") ?? ""));
}

/** Reports whether the viewport is a phone, which uses tap controls. */
export function isPhone(page: Page): boolean {
  return (page.viewportSize()?.width ?? 1000) < 600;
}

/** Adds a branch under the node in focus and names it. */
export async function addBranch(page: Page, parentName: string, childName: string): Promise<void> {
  await page.getByRole("button", { name: `Add a branch under ${parentName}`, exact: true }).click();
  const nameBox = page.getByRole("textbox", { name: "Name of Untitled", exact: true });
  await nameBox.fill(childName);
  await nameBox.blur();
  await expect(page.getByRole("textbox", { name: `Name of ${childName}`, exact: true })).toBeVisible();
}

/** Returns the card of the named child of the node in focus. */
export function nodeItem(page: Page, name: string): Locator {
  return page.getByRole("listitem", { name, exact: true });
}

/** Returns the node in focus, if it has the name. */
export function focusedNode(page: Page, name: string): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** Puts a listed child in focus; true when it had to move. */
export async function openNode(page: Page, name: string): Promise<boolean> {
  const isFocused = (await focusedNode(page, name).count()) > 0;
  if (isFocused) return false;
  const arrow = page.getByRole("link", { name: `Open ${name}`, exact: true }).first();
  // A drop or a reload can swallow one click; press again.
  await expect(async () => {
    await arrow.click({ delay: 150, timeout: 2000 });
    await expect(focusedNode(page, name)).toBeVisible({ timeout: 1000 });
  }).toPass();
  return true;
}

/** Follows the link from the node in focus back to its parent. */
export async function goBack(page: Page, parentName: string): Promise<void> {
  await page.getByRole("link", { name: `Back to ${parentName}`, exact: true }).click();
  await expect(focusedNode(page, parentName)).toBeVisible();
}

/** Sets a node's word weight, then shows the node shown before. */
export async function setWeight(page: Page, name: string, weight: number): Promise<void> {
  const hasMoved = await openNode(page, name);
  const box = page.getByRole("textbox", { name: `Word weight of ${name}`, exact: true });
  await box.fill(String(weight));
  await box.blur();
  await expect(box).toHaveValue(String(weight));
  if (hasMoved) await page.goBack();
}

/** Waits until the editor reports its latest change as saved. */
export async function waitForSaved(page: Page): Promise<void> {
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Saved");
}

/** Presses on the source and moves the mouse in steps. */
export async function startDrag(page: Page, source: Locator): Promise<void> {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (from === null) throw new Error("drag source is not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 20, { steps: 8 });
}

/** Follows a point of the target while lists scroll, then releases. */
export async function finishDrag(page: Page, target: Locator, verticalFraction = 0.5): Promise<void> {
  let lastY = Number.NaN;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const into = await target.boundingBox();
    if (into === null) throw new Error("drag target is not visible");
    const targetY = into.y + into.height * verticalFraction;
    await page.mouse.move(into.x + into.width / 2, targetY, { steps: 10 });
    await page.waitForTimeout(250);
    if (Math.abs(targetY - lastY) < 2) break;
    lastY = targetY;
  }
  await page.mouse.up();
}
