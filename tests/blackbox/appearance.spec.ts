import { expect, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";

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
