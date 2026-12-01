import { expect, type Locator, type Page } from "@playwright/test";

/** What the create card makes on the screen it is on. */
export type CreatedType = "root" | "leaf" | "branch";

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
  const lowestY = (page.viewportSize()?.height ?? 720) - 4;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const into = await target.boundingBox();
    if (into === null) throw new Error("drag target is not visible");
    const targetY = into.y + into.height * verticalFraction;
    // A target below the screen is reached by scrolling at its edge.
    await page.mouse.move(into.x + into.width / 2, Math.min(targetY, lowestY), { steps: 10 });
    await page.waitForTimeout(250);
    if (Math.abs(targetY - lastY) < 2) break;
    lastY = targetY;
  }
  await page.mouse.up();
  // A drop swallows clicks for a moment; wait it out.
  await page.waitForTimeout(150);
}

/** Names the create card and drags it into a list, once. */
export async function dragCreateCard(page: Page, type: CreatedType, name: string, listName: string): Promise<void> {
  await page.getByRole("textbox", { name: `New ${type} name`, exact: true }).fill(name);
  await startDrag(page, page.getByRole("button", { name: `Drag New ${type}`, exact: true }));
  await finishDrag(page, page.getByRole("list", { name: listName, exact: true }));
}

/** Creates a named item by dragging the create card into a list. */
export async function createByDrag(page: Page, type: CreatedType, name: string, listName: string): Promise<void> {
  const created = page.getByRole("list", { name: listName, exact: true }).getByRole("listitem", { name, exact: true });
  // A drag pressed while the list loads may not start.
  await expect(async () => {
    await dragCreateCard(page, type, name, listName);
    await expect(created.first()).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 30_000 });
}

/** Opens a Template or Story from its list by its name. */
export async function openTree(page: Page, listName: string, name: string): Promise<void> {
  const link = page.getByRole("list", { name: listName, exact: true }).getByRole("link", { name, exact: true });
  // A drag swallows clicks briefly after release; press like a hand.
  await link.first().click({ delay: 150 });
  await expect(page.getByRole("textbox", { name: `Name of ${name}`, exact: true })).toBeVisible({ timeout: 15_000 });
}

/** Creates a Template from the Templates page and opens it. */
export async function makeTemplate(page: Page, name: string): Promise<void> {
  await page.goto("/templates");
  await createByDrag(page, "root", name, "Templates");
  await openTree(page, "Templates", name);
}

/** Returns the names listed under the node in focus, in order. */
export async function namesUnder(page: Page, name: string): Promise<string[]> {
  const list = page.getByRole("list", { name: `Under ${name}`, exact: true });
  await expect(list).toBeAttached();
  const items = list.getByRole("listitem");
  return items.evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") ?? ""));
}

/** Adds a named branch under the node in focus. */
export async function addBranch(page: Page, parentName: string, childName: string): Promise<void> {
  await createByDrag(page, "branch", childName, `Under ${parentName}`);
}

/** Returns the list of cards under the node in focus. */
export function childList(page: Page): Locator {
  return page.getByRole("list", { name: /^Under / });
}

/** Returns the card of the named child of the node in focus. */
export function nodeItem(page: Page, name: string): Locator {
  return childList(page).getByRole("listitem", { name, exact: true });
}

/** Returns the drag handle on the named child's card. */
export function cardHandle(page: Page, name: string): Locator {
  return childList(page).getByRole("button", { name: `Drag ${name}`, exact: true });
}

/** Returns the landing spot after the last card, shown while carrying. */
export function endOfList(page: Page): Locator {
  return childList(page).getByRole("button", { name: "Place here", exact: true }).last();
}

/** Returns the bin, which shows while a card is carried. */
export function bin(page: Page): Locator {
  return page.getByLabel("Bin", { exact: true });
}

/** Returns the node in focus, if it has the name. */
export function focusedNode(page: Page, name: string): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** Puts a listed child in focus; true when it had to move. */
export async function openNode(page: Page, name: string): Promise<boolean> {
  const isFocused = (await focusedNode(page, name).count()) > 0;
  if (isFocused) return false;
  const link = childList(page).getByRole("link", { name, exact: true }).first();
  // A drop or a reload can swallow one click; press again.
  await expect(async () => {
    await link.click({ delay: 150, timeout: 2000 });
    await expect(focusedNode(page, name)).toBeVisible({ timeout: 1000 });
  }).toPass();
  return true;
}

/** Follows the back icon from the node in focus to its parent. */
export async function goBack(page: Page, parentName: string): Promise<void> {
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(focusedNode(page, parentName)).toBeVisible();
}

/** Sets a Template node's word weight, then shows the node shown before. */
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
  await expect(page.getByRole("main")).toHaveAttribute("data-saving", "false");
}
