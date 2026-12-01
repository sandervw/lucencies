import { expect, type Locator, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { textOf } from "./story-actions";
import { focusedNode, namesUnder, waitForSaved } from "./template-actions";

const DARK_BACKGROUND = "rgb(53, 65, 111)";
const LIGHT_BACKGROUND = "rgb(255, 246, 223)";

/** Expects the page behind every screen to have the colour. */
async function expectBackground(page: Page, colour: string): Promise<void> {
  await expect(page.locator("html")).toHaveCSS("background-color", colour);
}

test("UC-53 Theme", async ({ page }) => {
  await signUpAndVerify(page, "uc53");
  await page.goto("/stories");
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expectBackground(page, DARK_BACKGROUND);

  await page.getByRole("button", { name: "Switch to the light theme", exact: true }).click();
  await expectBackground(page, LIGHT_BACKGROUND);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expectBackground(page, LIGHT_BACKGROUND);
  await page.goto("/templates");
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
  await expectBackground(page, LIGHT_BACKGROUND);
  await expect(page.getByRole("button", { name: "Switch to the dark theme", exact: true })).toBeVisible();
});

/** Returns the landing spots a carried card may be placed on. */
function landingSpots(page: Page): Locator {
  return page.getByRole("button", { name: "Place here", exact: true });
}

/** Names the create card, taps its grip, and places it first. */
async function placeNew(page: Page, type: "root" | "leaf", name: string): Promise<void> {
  await page.getByRole("textbox", { name: `New ${type} name`, exact: true }).fill(name);
  await page.getByRole("button", { name: `Drag New ${type}`, exact: true }).tap();
  await landingSpots(page).first().tap();
}

test("UC-54 Phone", async ({ page }) => {
  await signUpAndVerify(page, "uc54");
  await page.goto("/stories");
  await placeNew(page, "root", "Pocket");
  await page.getByRole("list", { name: "Stories", exact: true }).getByRole("link", { name: "Pocket", exact: true }).tap();
  await expect(focusedNode(page, "Pocket")).toBeVisible({ timeout: 15_000 });
  await placeNew(page, "leaf", "First");
  await placeNew(page, "leaf", "Second");
  await expect.poll(() => namesUnder(page, "Pocket")).toEqual(["Second", "First"]);

  await textOf(page, "First").pressSequentially("Small screens write too.");
  await page.getByRole("button", { name: "Drag First", exact: true }).tap();
  await landingSpots(page).first().tap();
  await expect.poll(() => namesUnder(page, "Pocket")).toEqual(["First", "Second"]);
  const sidewaysScroll = await page.locator("html").evaluate((root) => root.scrollWidth - root.clientWidth);
  expect(sidewaysScroll).toBeLessThanOrEqual(0);
  await waitForSaved(page);

  await page.reload();
  await expect(textOf(page, "First")).toHaveValue("Small screens write too.", { timeout: 15_000 });
  expect(await namesUnder(page, "Pocket")).toEqual(["First", "Second"]);
});

test("UC-55 Navigation", async ({ page }) => {
  await signUpAndVerify(page, "uc55");
  await page.goto("/stories");
  const bar = page.getByRole("navigation", { name: "Main", exact: true });
  const marked = bar.locator('[aria-current="page"]');
  await expect(marked).toHaveText("Stories");

  await bar.getByRole("link", { name: "Templates", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
  await expect(marked).toHaveText("Templates");
  await bar.getByRole("link", { name: "Account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
  await expect(marked).toHaveText("Account");

  await bar.getByRole("link", { name: "Stories", exact: true }).click();
  await page.getByRole("link", { name: "Archive", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Archive" })).toBeVisible();
  await expect(marked).toHaveText("Stories");
});
