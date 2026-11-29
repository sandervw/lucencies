import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { addBranch, makeTemplate, openDetails, waitForSaved } from "./template-actions";

/** Creates a Story from the Stories page and opens it. */
export async function makeStory(page: Page, name: string): Promise<void> {
  await page.goto("/stories");
  await page.getByRole("textbox", { name: "New Story name" }).fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/stories\/.+/);
  await expect(page.getByRole("textbox", { name: `Name of ${name}`, exact: true })).toBeVisible({ timeout: 15_000 });
}

/** Adds a leaf under the parent node and names it. */
export async function addLeaf(page: Page, parentName: string, childName: string): Promise<void> {
  await page.getByRole("button", { name: `Add a leaf under ${parentName}`, exact: true }).click();
  const nameBox = page.getByRole("textbox", { name: "Name of Untitled", exact: true });
  await nameBox.fill(childName);
  await nameBox.blur();
  await expect(page.getByRole("textbox", { name: `Name of ${childName}`, exact: true })).toBeVisible();
}

/** Types text into a node's text box. */
export async function writeText(page: Page, name: string, text: string): Promise<void> {
  await openDetails(page, name);
  const box = page.getByRole("textbox", { name: `Text of ${name}`, exact: true });
  await box.fill(text);
  await box.blur();
}

/** Sets a node's word weight. */
export async function setWeight(page: Page, name: string, weight: string): Promise<void> {
  await openDetails(page, name);
  const box = page.getByRole("textbox", { name: `Word weight of ${name}`, exact: true });
  await box.fill(weight);
  await box.blur();
}

/** The sample Story: Tale > Part > Scene, then Tale > Ending. */
export const sampleStory = {
  name: "Tale",
  rootText: "Opening notes",
  branchText: "Part notes",
  sceneText: "Alpha beta gamma",
  endingText: "The end",
};

/** Builds the sample Story with branches and leaves that hold text. */
export async function buildSampleStory(page: Page): Promise<void> {
  await makeStory(page, sampleStory.name);
  await addLeaf(page, "Tale", "Part");
  await addLeaf(page, "Part", "Scene");
  await addLeaf(page, "Tale", "Ending");
  await writeText(page, "Tale", sampleStory.rootText);
  await writeText(page, "Part", sampleStory.branchText);
  await writeText(page, "Scene", sampleStory.sceneText);
  await writeText(page, "Ending", sampleStory.endingText);
  await waitForSaved(page);
}

/** Builds Outline > Act One > Beat, then Outline > Act Two. */
export async function buildSampleTemplate(page: Page): Promise<void> {
  await makeTemplate(page, "Outline");
  await addBranch(page, "Outline", "Act One");
  await addBranch(page, "Act One", "Beat");
  await addBranch(page, "Outline", "Act Two");
  await writeText(page, "Act One", "Setup notes");
  await setWeight(page, "Act One", "40");
  await writeText(page, "Beat", "Beat notes");
  await setWeight(page, "Act Two", "60");
  await waitForSaved(page);
}

/** Clicks a download button; returns the file's name and text. */
export async function downloadFrom(page: Page, buttonName: string): Promise<{ name: string; text: string }> {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  const download = await downloading;
  const path = await download.path();
  return { name: download.suggestedFilename(), text: await readFile(path, "utf8") };
}

/** Imports a file through the list's Import button. */
export async function importFile(page: Page, name: string, mimeType: string, text: string): Promise<void> {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const chooser = await choosing;
  await chooser.setFiles({ name, mimeType, buffer: Buffer.from(text, "utf8") });
}

/** Returns the lines of a file that hold something. */
export function filledLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}
