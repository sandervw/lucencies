import { expect, test } from "@playwright/test";
import { signUpAndVerify, startingPassword, submitLogIn } from "./account-actions";
import { openAccount } from "./billing-actions";

test("UC-51 Delete an account", async ({ page }) => {
  const address = await signUpAndVerify(page, "uc51");
  await page.goto("/stories");
  await openAccount(page);
  await page.getByRole("main").getByRole("button", { name: "Delete account", exact: true }).click();
  const confirmation = page.getByRole("alertdialog");
  await confirmation.getByRole("textbox").fill("delete my account");
  await confirmation.getByRole("button", { name: "Delete account", exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("region", { name: "Sample Story" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Log in" })).toBeVisible();

  await submitLogIn(page, address, startingPassword);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/stories");
  await expect(page).toHaveURL(/\/(signup|login)$/);
});
