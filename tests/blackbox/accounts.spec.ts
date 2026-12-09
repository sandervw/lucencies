import { expect, test } from "@playwright/test";
import { freshEmail, linkFromMail, listed, startingPassword, submitLogIn, useOwnClientAddress } from "./actions";

const LIGHT_BACKGROUND = "rgb(255, 246, 223)";

test("Accounts: sign up, navigate, theme, log out, reset, log in, delete", async ({ page }) => {
  await useOwnClientAddress(page);
  const address = freshEmail("accounts");
  const newPassword = "brand-new-password-2";
  const sections = page.getByRole("navigation", { name: "Sections", exact: true });

  await test.step("UC-04, UC-05 Sign up with email and verify it", async () => {
    await page.goto("/signup");
    await page.getByRole("textbox", { name: "Email" }).fill(address);
    await page.getByRole("textbox", { name: "Password" }).fill(startingPassword);
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await expect(page.getByRole("button", { name: /resend/i })).toBeVisible();
    await page.goto(await linkFromMail(page, address, /verify/i));
    await expect(page.getByText(`Your email ${address} is verified.`)).toBeVisible();
  });

  await test.step("UC-55 Navigation", async () => {
    await page.goto("/stories");
    for (const name of ["Templates", "Archive", "Account", "Stories"]) {
      await sections.getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("heading", { name })).toBeVisible();
      await expect(sections.locator('[aria-current="page"]')).toHaveText(name);
    }
  });

  await test.step("UC-53 Theme", async () => {
    await page.getByRole("button", { name: "Switch to the light theme", exact: true }).click();
    await expect(page.locator("html")).toHaveCSS("background-color", LIGHT_BACKGROUND);
    await page.route("**/*", (route) => (route.request().resourceType() === "script" ? route.abort() : route.fallback()));
    await page.reload();
    // With no script loaded, the page starts in the light theme.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.unroute("**/*");
    await page.goto("/templates");
    await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("background-color", LIGHT_BACKGROUND);
  });

  await test.step("UC-08 Log out", async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
    await page.goto("/stories");
    await expect(page).toHaveURL(/\/login$/);
  });

  await test.step("UC-09 Forgot password", async () => {
    await page.getByRole("link", { name: /forgot password/i }).click();
    await page.getByRole("textbox", { name: "Email" }).fill(address);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await page.goto(await linkFromMail(page, address, /reset/i));
    await page.getByRole("textbox", { name: "New password" }).fill(newPassword);
    await page.getByRole("button", { name: "Set password" }).click();
    await expect(page.getByText("Your new password is set.")).toBeVisible();
  });

  await test.step("UC-07, UC-11 Wrong password, then too many attempts", async () => {
    await submitLogIn(page, address, startingPassword);
    await expect(page.getByRole("alert")).not.toBeEmpty();
    // The server test proves the limit; here the form shows its refusal.
    const refusal = { error: { code: "rate_limited", message: "Try again later." } };
    await page.route("**/api/auth/sign-in/email", (route) => route.fulfill({ status: 429, json: refusal }));
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert")).toContainText(/try again later/i);
    await page.unroute("**/api/auth/sign-in/email");
  });

  await test.step("UC-06 Log in", async () => {
    await page.getByRole("textbox", { name: "Password" }).fill(newPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/stories$/);
    await expect(listed(page, "Stories")).toHaveCount(0);
    const home = await page.goto("/");
    // The server redirects, so the landing page is never sent.
    expect(home?.request().redirectedFrom()?.url()).toMatch(/\/$/);
    await expect(page).toHaveURL(/\/stories$/);
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveCount(0);
  });

  await test.step("UC-51 Delete an account", async () => {
    await sections.getByRole("link", { name: "Account", exact: true }).click();
    await page.getByRole("main").getByRole("button", { name: "Delete account", exact: true }).click();
    const confirmation = page.getByRole("alertdialog");
    await confirmation.getByRole("textbox").fill("delete my account");
    await confirmation.getByRole("button", { name: "Delete account", exact: true }).click();
    await expect(page.getByRole("region", { name: "Sample Story" })).toBeVisible();
    await page.goto("/stories");
    await expect(page).toHaveURL(/\/(signup|login)$/);
  });
});
