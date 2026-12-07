import { type Browser, expect, type Locator, type Page } from "@playwright/test";
import { useOwnClientAddress } from "./account-actions";
import { waitForSaved } from "./template-actions";

/** Sends one client address on Share link pages and every API call. */
export async function useOwnReadAddress(page: Page): Promise<string> {
  const address = await useOwnClientAddress(page);
  await page.route("**/read/**", async (route) => {
    await route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } });
  });
  return address;
}

/** Opens a fresh browser with no session, as anyone with the link. */
export async function openAsAnyone(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const reader = await context.newPage();
  await useOwnReadAddress(reader);
  return reader;
}

/** Saves a Pen name on the Account page. */
export async function setPenName(page: Page, penName: string): Promise<void> {
  await page.goto("/account");
  const field = page.getByRole("textbox", { name: "Pen name", exact: true });
  await field.fill(penName);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(field).toHaveValue(penName);
}

/** Returns the editor sidebar's Publish or Share button. */
export function shareButton(page: Page): Locator {
  return page.getByRole("complementary").getByRole("button", { name: /^(Publish|Share)/ });
}

/** Confirms the open Publish or Share dialog; returns the Share link. */
async function confirmAndReadLink(page: Page, action: "Publish" | "Share"): Promise<string> {
  await waitForSaved(page);
  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: action, exact: true }).click();
  const link = await dialog.getByRole("textbox", { name: "Share link", exact: true }).inputValue();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  return link;
}

/** Publishes the Story open in the editor; returns its Share link. */
export async function publishStory(page: Page): Promise<string> {
  return confirmAndReadLink(page, "Publish");
}

/** Shares the Template open in the editor; returns its Share link. */
export async function shareTemplate(page: Page): Promise<string> {
  return confirmAndReadLink(page, "Share");
}

/** Opens the Publish or Share dialog from the editor's sidebar. */
export async function openShareDialog(page: Page): Promise<Locator> {
  await shareButton(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Expects a Share link's page to say it is no longer shared. */
export async function expectNoLongerShared(reader: Page, link: string): Promise<void> {
  await reader.goto(link);
  await expect(reader.getByRole("heading", { name: "This link is no longer shared" })).toBeVisible();
}
