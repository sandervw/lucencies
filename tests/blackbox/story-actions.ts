import { expect, type Locator, type Page } from "@playwright/test";
import {
  bin,
  cardHandle,
  createByDrag,
  finishDrag,
  focusedNode,
  nodeItem,
  openTree,
  startDrag,
} from "./template-actions";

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
  await createByDrag(page, "root", name, "Stories");
  await openTree(page, "Stories", name);
}

/** Starts a Story by dragging a Template into Stories, and opens it. */
export async function startStoryFromTemplate(page: Page, templateName: string): Promise<void> {
  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories", exact: true });
  const handle = page.getByRole("button", { name: `Drag Template ${templateName}`, exact: true });
  // A drag pressed while the list loads may not start.
  await expect(async () => {
    await startDrag(page, handle);
    await finishDrag(page, stories);
    await expect(stories.getByRole("listitem", { name: templateName, exact: true }).first()).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 30_000 });
  await openTree(page, "Stories", templateName);
}

/** Adds a named leaf under the node in focus. */
export async function addLeaf(page: Page, parentName: string, childName: string): Promise<void> {
  await createByDrag(page, "leaf", childName, `Under ${parentName}`);
}

/** Returns the text box of the named node on the screen. */
export function textOf(page: Page, name: string): Locator {
  return page.getByRole("textbox", { name: `Text of ${name}`, exact: true }).first();
}

/** Returns a node's text as shown, one line per row. */
export async function shownTextOf(page: Page, name: string): Promise<string> {
  const lines = await textOf(page, name).locator("p").allTextContents();
  return lines.join("\n");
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

/** Drags a listed node to the bin, which deletes it at once. */
export async function deleteNode(page: Page, name: string): Promise<void> {
  await startDrag(page, cardHandle(page, name));
  await expect(bin(page)).toBeVisible();
  await finishDrag(page, bin(page));
  await expect(nodeItem(page, name)).toHaveCount(0);
}

/** Drags a Tree from its list to the bin and confirms. */
export async function deleteTree(page: Page, name: string): Promise<void> {
  await startDrag(page, page.getByRole("main").getByRole("button", { name: `Drag ${name}`, exact: true }));
  await expect(bin(page)).toBeVisible();
  await finishDrag(page, bin(page));
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText(name);
  // A drag swallows clicks briefly after release; press like a hand.
  await confirmation.getByRole("button", { name: "Delete" }).click({ delay: 150 });
}

/** Sets the Story's word limit on its root, which is in focus. */
export async function setStoryLimit(page: Page, limit: number): Promise<void> {
  const box = page.getByRole("textbox", { name: "Word limit", exact: true });
  await box.fill(String(limit));
  await box.blur();
}

/** Returns the archive area, which shows while a Story is carried. */
export function archiveArea(page: Page, label: "Archive" | "Restore"): Locator {
  return page.getByRole("button", { name: label, exact: true });
}

/** Drags a Story from its list to the archive area. */
export async function moveStory(page: Page, name: string, label: "Archive" | "Restore"): Promise<void> {
  await page.goto(label === "Archive" ? "/stories" : "/archive");
  const list = page.getByRole("list", { name: label === "Archive" ? "Stories" : "Archive", exact: true });
  await startDrag(page, page.getByRole("main").getByRole("button", { name: `Drag ${name}`, exact: true }));
  await expect(archiveArea(page, label)).toBeVisible();
  await finishDrag(page, archiveArea(page, label));
  await expect(list.getByRole("link", { name, exact: true })).toHaveCount(0);
}
