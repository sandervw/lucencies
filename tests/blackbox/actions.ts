import { readFile } from "node:fs/promises";
import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";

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
  await page.route(/\/(api|read)\//, async (route) => {
    await route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } });
  });
  return address;
}

/** Waits for a mail whose subject matches, and returns its first link. */
export async function linkFromMail(page: Page, address: string, subject: RegExp): Promise<string> {
  let link = "";
  await expect(async () => {
    const response = await page.request.get(`/api/local-mail?to=${encodeURIComponent(address)}`);
    const { mail } = (await response.json()) as { mail: { subject: string; text: string }[] };
    const found = mail.findLast((message) => subject.test(message.subject))?.text.match(/https?:\/\/\S+/);
    expect(found).toBeTruthy();
    link = found![0];
  }).toPass({ timeout: 10_000 });
  return link;
}

/** Signs up a fresh account, verifies it, and returns its email. */
export async function signUpAndVerify(page: Page, label: string): Promise<string> {
  const clientAddress = await useOwnClientAddress(page);
  const address = freshEmail(label);
  const data = { email: address, password: startingPassword, name: label, callbackURL: "/email-verified" };
  // Posted as the form would, without the bot-check wait.
  const headers = { origin: String(test.info().project.use.baseURL), "cf-connecting-ip": clientAddress, "x-turnstile-token": "test" };
  const signedUp = await page.request.post("/api/auth/sign-up/email", { headers, data });
  expect(signedUp.ok(), await signedUp.text()).toBe(true);
  await page.goto(await linkFromMail(page, address, /verify/i));
  await expect(page.getByText(`Your email ${address} is verified.`)).toBeVisible();
  return address;
}

/** Opens a second browser signed in as another fresh Writer. */
export async function secondWriter(browser: Browser, label: string): Promise<Page> {
  const second = await (await browser.newContext()).newPage();
  await signUpAndVerify(second, label);
  return second;
}

/** Opens a fresh browser with no session, as anyone with the link. */
export async function openAsAnyone(browser: Browser): Promise<Page> {
  const reader = await (await browser.newContext()).newPage();
  await useOwnClientAddress(reader);
  return reader;
}

/** Fills and submits the log-in form. */
export async function submitLogIn(page: Page, address: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email" }).fill(address);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

// Presses on the source and moves the mouse in steps.
async function startDrag(page: Page, source: Locator): Promise<void> {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (from === null) throw new Error("drag source is not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 20, { steps: 3 });
}

// Follows a point of the target while lists scroll, then releases.
async function finishDrag(page: Page, target: Locator, verticalFraction = 0.5): Promise<void> {
  let lastY = Number.NaN;
  const lowestY = (page.viewportSize()?.height ?? 720) - 4;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const into = await target.boundingBox();
    if (into === null) throw new Error("drag target is not visible");
    const targetY = into.y + into.height * verticalFraction;
    // A target below the screen is reached by scrolling at its edge.
    await page.mouse.move(into.x + into.width / 2, Math.min(targetY, lowestY), { steps: 4 });
    await page.waitForTimeout(80);
    if (Math.abs(targetY - lastY) < 2) break;
    lastY = targetY;
  }
  await page.mouse.up();
  // A drop swallows clicks for a moment; wait it out.
  await page.waitForTimeout(150);
}

/** Drags a source onto a target, start to finish. */
export async function drag(page: Page, source: Locator, target: Locator, verticalFraction = 0.5): Promise<void> {
  await startDrag(page, source);
  await expect(target).toBeVisible();
  await finishDrag(page, target, verticalFraction);
}

/** What a create card makes: a Tree, a leaf, or a branch. */
export type CreatedType = "root" | "leaf" | "branch";

/** Returns the create card's name field. */
export function newNameField(page: Page, type: CreatedType): Locator {
  return page.getByRole("textbox", { name: `New ${type} name`, exact: true });
}

/** Returns the create card's grip. */
export function newCardGrip(page: Page, type: CreatedType): Locator {
  return page.getByRole("button", { name: `Drag New ${type}`, exact: true });
}

/** Returns the landing spots that show while a card is carried. */
export function landingSpots(within: Page | Locator): Locator {
  return within.getByRole("button", { name: "Place here", exact: true });
}

/** Creates a named item by dragging the create card into a list. */
export async function createByDrag(page: Page, type: CreatedType, name: string, listName: string): Promise<void> {
  const list = page.getByRole("list", { name: listName, exact: true });
  // A drag pressed while the list loads may not start.
  await expect(async () => {
    await newNameField(page, type).fill(name);
    await drag(page, newCardGrip(page, type), list);
    await expect(list.getByRole("listitem", { name, exact: true }).first()).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 30_000 });
}

/** Drags a Template's card from the right sidebar into a list. */
export async function dragTemplateInto(page: Page, name: string, listName: string): Promise<void> {
  const card = page.getByRole("button", { name: `Drag Template ${name}`, exact: true });
  await drag(page, card, page.getByRole("list", { name: listName, exact: true }));
}

/** Returns the links of the Stories, Templates, or Archive list. */
export function listed(page: Page, listName: string): Locator {
  return page.getByRole("list", { name: listName, exact: true }).getByRole("link");
}

/** Opens a list page, then a Template or Story by name. */
export async function openTree(page: Page, listName: "Stories" | "Templates", name: string): Promise<void> {
  await page.goto(`/${listName.toLowerCase()}`);
  await listed(page, listName).filter({ hasText: name }).first().click();
  await expect(focusedNode(page, name)).toBeVisible({ timeout: 15_000 });
}

/** Imports a file through the list's Import button. */
export async function importFile(page: Page, name: string, text: string): Promise<void> {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const mimeType = name.endsWith(".json") ? "application/json" : "text/markdown";
  await (await choosing).setFiles({ name, mimeType, buffer: Buffer.from(text, "utf8") });
}

/** Imports a file into a list and opens the Tree it makes. */
export async function importAndOpen(page: Page, listName: "Stories" | "Templates", file: { name: string; text: string }): Promise<void> {
  await page.goto(`/${listName.toLowerCase()}`);
  await importFile(page, file.name, file.text);
  const treeName = file.name.replace(/\.[^.]*$/, "");
  await listed(page, listName).filter({ hasText: treeName }).first().click({ timeout: 15_000 });
  await expect(focusedNode(page, treeName)).toBeVisible({ timeout: 15_000 });
}

/** Returns a Template file: a root and its branches. */
export function templateFile(name: string, branches: readonly { name: string; text?: string; wordWeight?: number }[]): { name: string; text: string } {
  const fileNode = (node: { name: string; text?: string; wordWeight?: number }, children: object[] = []) => ({
    name: node.name,
    text: node.text ?? "",
    wordWeight: node.wordWeight ?? 100,
    children,
  });
  const root = fileNode({ name, text: `${name} root note` }, branches.map((branch) => fileNode(branch)));
  return { name: `${name}.json`, text: JSON.stringify({ formatVersion: 1, root }) };
}

/** Clicks a download button; returns the file's name and text. */
export async function downloadFrom(page: Page, buttonName: string): Promise<{ name: string; text: string }> {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  const download = await downloading;
  return { name: download.suggestedFilename(), text: await readFile(await download.path(), "utf8") };
}

/** Returns the node in focus, if it has the name. */
export function focusedNode(page: Page, name: string): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** Returns the list of cards under the node in focus. */
export function childList(page: Page): Locator {
  return page.getByRole("list", { name: /^Under / });
}

/** Returns the names listed under the node in focus, in order. */
export async function namesUnder(page: Page): Promise<string[]> {
  await expect(childList(page)).toBeAttached();
  return childList(page)
    .getByRole("listitem")
    .evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") ?? ""));
}

/** Returns the drag handle on the named child's card. */
export function cardHandle(page: Page, name: string): Locator {
  return childList(page).getByRole("button", { name: `Drag ${name}`, exact: true });
}

/** Returns the drag handle of the node in focus. */
export function focusHandle(page: Page, name: string): Locator {
  return focusedNode(page, name).getByRole("button", { name: `Drag ${name}`, exact: true });
}

/** Returns the Done tick of the named leaf. */
export function doneTick(page: Page, name: string): Locator {
  return page.getByRole("checkbox", { name: `Done: ${name}` });
}

/** Returns the bin, which shows while a card is carried. */
export function bin(page: Page): Locator {
  return page.getByLabel("Bin", { exact: true });
}

/** Puts a listed child in focus. */
export async function openNode(page: Page, name: string): Promise<void> {
  const link = childList(page).getByRole("link", { name, exact: true }).first();
  // A drop or a reload can swallow one click; press again.
  await expect(async () => {
    await link.click({ delay: 150, timeout: 2000 });
    await expect(focusedNode(page, name)).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/** Follows the back icon from the node in focus to its parent. */
export async function goBack(page: Page, parentName: string): Promise<void> {
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(focusedNode(page, parentName)).toBeVisible();
}

/** Waits until the editor reports its latest change as saved. */
export async function waitForSaved(page: Page): Promise<void> {
  await expect(page.getByRole("main")).toHaveAttribute("data-saving", "false");
}

/** Returns a node's Name, Text, or Word weight field. */
export function fieldOf(page: Page, field: "Name" | "Text" | "Word weight", name: string): Locator {
  return page.getByRole("textbox", { name: `${field} of ${name}`, exact: true }).first();
}

/** Fills a field of a node and leaves it, which saves. */
export async function fillField(field: Locator, value: string): Promise<void> {
  await field.fill(value);
  await field.blur();
}

/** Sets the word limit of the Story in focus. */
export async function setWordLimit(page: Page, wordLimit: string): Promise<void> {
  await fillField(page.getByRole("textbox", { name: "Word limit", exact: true }), wordLimit);
}

/** Drags the Story in focus onto the archive area. */
export async function archiveOpenStory(page: Page, name: string): Promise<void> {
  await drag(page, focusHandle(page, name), page.getByRole("button", { name: "Archive", exact: true }));
  await expect(page).toHaveURL(/\/stories$/);
}

/** Types into the end of a node's text, key by key. */
export async function typeInto(page: Page, name: string, text: string): Promise<void> {
  const box = fieldOf(page, "Text", name);
  await box.click();
  await box.press("Control+End");
  await box.pressSequentially(text);
}

/** Returns the word count shown on the named node. */
export function countOf(page: Page, name: string): Locator {
  const card = childList(page).getByRole("listitem", { name, exact: true });
  return focusedNode(page, name).or(card).first().getByText(/\bwords?\b/).first();
}

/** Drags a Tree's card from its list onto a target. */
export async function dragFromList(page: Page, name: string, target: Locator): Promise<void> {
  await drag(page, page.getByRole("main").getByRole("button", { name: `Drag ${name}`, exact: true }).first(), target);
}

/** Confirms the delete dialog that names what goes. */
export async function confirmDelete(page: Page, name: string): Promise<void> {
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText(name);
  // A drag swallows clicks briefly after release; press like a hand.
  await confirmation.getByRole("button", { name: "Delete" }).click({ delay: 150 });
}
