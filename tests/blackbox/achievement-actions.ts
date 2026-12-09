import { expect, type Locator, type Page } from "@playwright/test";

/** Opens Achievements from the left sidebar. */
export async function openAchievements(page: Page): Promise<void> {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Achievements", exact: true }).click();
  await expect(page.getByRole("region", { name: "Social" })).toBeVisible();
}

/** Returns the listed achievement with the name. */
export function achievement(page: Page, name: string): Locator {
  const heading = page.getByRole("heading", { name, exact: true, level: 3 });
  return page.getByRole("main").getByRole("listitem").filter({ has: heading });
}

/** Expects each named achievement to show as earned. */
export async function expectEarned(page: Page, names: readonly string[]): Promise<void> {
  for (const name of names) await expect(achievement(page, name)).toContainText(/Earned [A-Z][a-z]+ \d{1,2}, \d{4}/);
}
