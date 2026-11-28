import { expect, type Page } from "@playwright/test";

/** The password every fresh test account starts with. */
export const startingPassword = "starting-password-1";

/** Returns a unique email address for a fresh account. */
export function freshEmail(label: string): string {
  return `${label}-${crypto.randomUUID()}@example.test`;
}

/** Sends a random client address so rate limits stay per test. */
export async function useOwnClientAddress(page: Page): Promise<void> {
  const octet = () => Math.floor(Math.random() * 250) + 1;
  const address = `10.${octet()}.${octet()}.${octet()}`;
  await page.route("**/api/**", async (route) => {
    await route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } });
  });
}

/** Returns every captured mail sent to the address, oldest first. */
export async function readMail(page: Page, address: string): Promise<{ subject: string; text: string }[]> {
  const response = await page.request.get(`/api/local-mail?to=${encodeURIComponent(address)}`);
  const body = (await response.json()) as { mail: { subject: string; text: string }[] };
  return body.mail;
}

/** Waits for a mail whose subject matches, and returns its first link. */
export async function linkFromMail(page: Page, address: string, subject: RegExp): Promise<string> {
  let link = "";
  await expect(async () => {
    const mail = await readMail(page, address);
    const match = mail.filter((message) => subject.test(message.subject)).at(-1);
    const found = match?.text.match(/https?:\/\/\S+/);
    expect(found).toBeTruthy();
    link = found![0];
  }).toPass({ timeout: 10_000 });
  return link;
}

/** Fills and submits the sign-up form for the address. */
export async function submitSignUp(page: Page, address: string, password = startingPassword): Promise<void> {
  await page.goto("/signup");
  await page.getByRole("textbox", { name: "Email" }).fill(address);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
}

/** Signs up a fresh account, verifies it, and returns its email. */
export async function signUpAndVerify(page: Page, label: string): Promise<string> {
  await useOwnClientAddress(page);
  const address = freshEmail(label);
  await submitSignUp(page, address);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await linkFromMail(page, address, /verify/i));
  await expect(page.getByText(`Your email ${address} is verified.`)).toBeVisible();
  return address;
}

/** Fills and submits the log-in form. */
export async function submitLogIn(page: Page, address: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email" }).fill(address);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

/** Logs out through the main navigation, as the Writer would. */
export async function logOut(page: Page): Promise<void> {
  const logOutButton = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Log out" });
  await expect(logOutButton).toBeInViewport();
  await logOutButton.click({ timeout: 10_000 });
  await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
}

/** Drops the session, like opening a fresh browser. */
export async function forgetSession(page: Page): Promise<void> {
  await page.context().clearCookies();
}
