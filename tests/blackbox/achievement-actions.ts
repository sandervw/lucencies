import { expect, type Locator, type Page } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { setPenName, useOwnReadAddress } from "./sharing-actions";
import { textOf } from "./story-actions";

/** A person's pace: a key about every tenth of a second. */
export const PERSON_DELAY = 100;

/** Returns distinct short words that each hold a vowel: a1 a2 ... */
export function shortWords(count: number, prefix = "a"): string {
  return Array.from({ length: count }, (_unused, index) => `${prefix}${index + 1}`).join(" ");
}

/** Signs up a Writer with a Pen name and its own address. */
export async function penWriter(page: Page, label: string): Promise<string> {
  const address = await signUpAndVerify(page, label);
  await useOwnReadAddress(page);
  await setPenName(page, "Quill Penhand");
  return address;
}

/** Types into a node's text at a person's pace, then pauses. */
export async function typeAtPace(page: Page, name: string, text: string): Promise<void> {
  const box = textOf(page, name);
  await box.click();
  await box.press("Control+End");
  await box.pressSequentially(text, { delay: PERSON_DELAY });
  await page.waitForTimeout(1500);
}

/** Opens Achievements from the left sidebar, or by its address. */
export async function openAchievements(page: Page): Promise<void> {
  const link = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Achievements", exact: true });
  if ((await link.count()) > 0) {
    const editor = page.getByRole("main");
    if ((await editor.getAttribute("data-saving")) !== null) await expect(editor).toHaveAttribute("data-saving", "false");
    await link.click();
  } else {
    await page.goto("/achievements");
  }
  await expect(page.getByRole("heading", { name: "Achievements", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Social" })).toBeVisible();
}

/** Returns a category of the Achievements page. */
export function category(page: Page, name: string): Locator {
  return page.getByRole("main").getByRole("region", { name, exact: true });
}

/** Returns the total so far shown under a category's heading. */
export async function totalOf(page: Page, name: string): Promise<string> {
  const lines = (await category(page, name).innerText()).split("\n").map((line) => line.trim());
  return lines.filter(Boolean)[1] ?? "";
}

/** Returns the listed achievement with the name. */
export function achievement(page: Page, name: string): Locator {
  return page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name, exact: true, level: 3 }) });
}

/** Expects an achievement to show as earned. */
export async function expectEarned(page: Page, name: string): Promise<void> {
  await expect(achievement(page, name)).toContainText(/Earned [A-Z][a-z]+ \d{1,2}, \d{4}/);
}

/** Expects an achievement to show as not earned. */
export async function expectNotEarned(page: Page, name: string): Promise<void> {
  await expect(achievement(page, name)).toBeVisible();
  await expect(achievement(page, name)).not.toContainText("Earned");
}

/** Reads the Typed words total: "No words typed yet" is 0. */
export async function typedWords(page: Page): Promise<number> {
  const match = (await totalOf(page, "Words")).match(/([\d,]+) words? typed/);
  return match === null ? 0 : Number(match[1].replaceAll(",", ""));
}

/** Reads a time total, such as "1 minute 5 seconds", in seconds. */
export async function secondsOf(page: Page, name: "Writing time" | "Reading time"): Promise<number> {
  const text = await totalOf(page, name);
  const part = (unit: string) => Number(text.match(new RegExp(`(\\d+) ${unit}`))?.[1] ?? 0);
  return part("hour") * 3600 + part("minute") * 60 + part("second");
}

/** Returns the notice of a newly earned achievement. */
export function notice(page: Page, name: string): Locator {
  return page.getByRole("status").getByRole("link", { name: new RegExp(`Achievement earned ${name}\\b`) });
}

/** Returns the badges on a Story's root, in the editor. */
export function storyBadges(page: Page): Locator {
  return page.getByRole("list", { name: "This Story's badges", exact: true }).getByRole("listitem");
}

/** Returns the Like button on a Share link's page, liked or not. */
export function likeButton(page: Page): Locator {
  return page.getByRole("main").getByRole("button", { name: /^Liked?$/ });
}
