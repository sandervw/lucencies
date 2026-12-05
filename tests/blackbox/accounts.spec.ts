import { expect, test } from "@playwright/test";
import {
  forgetSession,
  freshEmail,
  linkFromMail,
  logOut,
  postAuth,
  readMail,
  signUpAndVerify,
  startingPassword,
  submitLogIn,
  submitSignUp,
  useOwnClientAddress,
} from "./account-actions";
import { writeText } from "./file-actions";
import { addLeaf, makeStory } from "./story-actions";
import { waitForSaved } from "./template-actions";

test("UC-04 Sign up with email", async ({ page }) => {
  await useOwnClientAddress(page);
  const address = freshEmail("uc04");
  await submitSignUp(page, address);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("button", { name: /resend/i })).toBeVisible();
  await expect.poll(async () => (await readMail(page, address)).map((mail) => mail.subject)).toContainEqual(
    expect.stringMatching(/verify/i),
  );
});

test("UC-05 Verify email", async ({ page }) => {
  await useOwnClientAddress(page);
  const address = freshEmail("uc05");
  await submitSignUp(page, address);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await linkFromMail(page, address, /verify/i));
  await expect(page.getByText(`Your email ${address} is verified.`)).toBeVisible();
});

test("UC-06 Log in", async ({ page }) => {
  const address = await signUpAndVerify(page, "uc06");
  await forgetSession(page);
  await submitLogIn(page, address, startingPassword);
  await expect(page).toHaveURL(/\/stories$/);
  await expect(page.getByRole("link", { name: "Sign up" })).toHaveCount(0);
  const home = await page.goto("/");
  // The server redirects, so the landing page is never sent
  expect(home?.request().redirectedFrom()?.url()).toMatch(/\/$/);
  await expect(page).toHaveURL(/\/stories$/);
  await expect(page.getByRole("link", { name: "Sign up" })).toHaveCount(0);
});

test("UC-07 Wrong password", async ({ page }) => {
  const address = await signUpAndVerify(page, "uc07");
  await forgetSession(page);
  await submitLogIn(page, address, "not-the-password");
  const wrongPasswordError = page.getByRole("alert");
  await expect(wrongPasswordError).not.toBeEmpty();
  const wrongPasswordText = await wrongPasswordError.innerText();
  await submitLogIn(page, freshEmail("uc07-nobody"), "not-the-password");
  await expect(page.getByRole("alert")).toHaveText(wrongPasswordText);
  await expect(page).toHaveURL(/\/login$/);
});

test("UC-08 Log out", async ({ page }) => {
  await signUpAndVerify(page, "uc08");
  await logOut(page);
  await page.goto("/stories");
  await expect(page).toHaveURL(/\/login$/);
});

test("UC-09 Forgot password", async ({ page }) => {
  const address = await signUpAndVerify(page, "uc09");
  await forgetSession(page);
  await page.goto("/login");
  await page.getByRole("link", { name: /forgot password/i }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(address);
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await linkFromMail(page, address, /reset/i));
  const newPassword = "brand-new-password-2";
  await page.getByRole("textbox", { name: "New password" }).fill(newPassword);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByText("Your new password is set.")).toBeVisible();

  await submitLogIn(page, address, startingPassword);
  await expect(page.getByRole("alert")).not.toBeEmpty();
  await expect(page).toHaveURL(/\/login$/);
  await submitLogIn(page, address, newPassword);
  await expect(page).toHaveURL(/\/stories$/);
});

test("UC-11 Too many attempts", async ({ page }) => {
  const clientAddress = await useOwnClientAddress(page);
  const wrongLogIn = { email: freshEmail("uc11"), password: "wrong-password-every-time" };
  // Quick wrong attempts use up the allowance; the form shows the refusal.
  let status = 0;
  for (let attempt = 0; attempt < 30 && status !== 429; attempt += 1) {
    status = (await postAuth(page, "sign-in/email", clientAddress, wrongLogIn)).status();
  }
  expect(status).toBe(429);
  await submitLogIn(page, wrongLogIn.email, wrongLogIn.password);
  await expect(page.getByRole("alert")).toContainText(/try again later/i);
});

test("UC-12 No Google on previews", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByText(/continue with google/i)).toHaveCount(0);
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
  await expect(page.getByText(/continue with google/i)).toHaveCount(0);

  const address = await signUpAndVerify(page, "uc12");
  await forgetSession(page);
  await submitLogIn(page, address, startingPassword);
  await expect(page).toHaveURL(/\/stories$/);
});

test("UC-13 Another writer's address", async ({ page }) => {
  await signUpAndVerify(page, "uc13-first");
  await makeStory(page, "Private Tale");
  await addLeaf(page, "Private Tale", "Hidden Scene");
  await writeText(page, "Hidden Scene", "Secret words here");
  await waitForSaved(page);
  const storyAddress = page.url();

  await forgetSession(page);
  await signUpAndVerify(page, "uc13-second");
  await page.goto(storyAddress);
  await expect(page.getByText(/not found/i)).toBeVisible();
  await expect(page.getByText(/Private Tale|Hidden Scene|Secret words/)).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: /Private Tale|Hidden Scene/ })).toHaveCount(0);
});
