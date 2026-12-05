import { type APIResponse, expect, type Page, test } from "@playwright/test";

/** The password every fresh test account starts with. */
export const startingPassword = "starting-password-1";

/** Returns a unique email address for a fresh account. */
export function freshEmail(label: string): string {
  return `${label}-${crypto.randomUUID()}@example.test`;
}

/** Sends and returns a random client address; rate limits stay per test. */
export async function useOwnClientAddress(page: Page): Promise<string> {
  const octet = () => Math.floor(Math.random() * 250) + 1;
  const address = `10.${octet()}.${octet()}.${octet()}`;
  await page.route("**/api/**", async (route) => {
    await route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } });
  });
  return address;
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

/** Posts to an auth endpoint as the client, skipping the bot-check wait. */
export async function postAuth(page: Page, path: string, clientAddress: string, data: object): Promise<APIResponse> {
  const origin = String(test.info().project.use.baseURL);
  const headers = { origin, "cf-connecting-ip": clientAddress, "x-turnstile-token": "test" };
  return page.request.post(`/api/auth/${path}`, { headers, data });
}

/** Signs up a fresh account, verifies it, and returns its email. */
export async function signUpAndVerify(page: Page, label: string): Promise<string> {
  const clientAddress = await useOwnClientAddress(page);
  const address = freshEmail(label);
  // UC-04 tests the sign-up form; other tests only need the account.
  const data = { email: address, password: startingPassword, name: label, callbackURL: "/email-verified" };
  const signedUp = await postAuth(page, "sign-up/email", clientAddress, data);
  expect(signedUp.ok(), await signedUp.text()).toBe(true);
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
