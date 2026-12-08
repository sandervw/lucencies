import { expect, type Page, test } from "@playwright/test";
import { fieldOf, focusedNode, listed, namesUnder, signUpAndVerify, waitForSaved } from "./actions";

/** Names the create card, taps its grip, and places it first. */
async function placeNew(page: Page, type: "root" | "leaf", name: string): Promise<void> {
  await page.getByRole("textbox", { name: `New ${type} name`, exact: true }).fill(name);
  await page.getByRole("button", { name: `Drag New ${type}`, exact: true }).tap();
  await page.getByRole("button", { name: "Place here", exact: true }).first().tap();
}

test("Phone: place, write, and move by tapping", async ({ page }) => {
  await signUpAndVerify(page, "phone");

  await test.step("UC-54 Phone", async () => {
    await page.goto("/stories");
    await placeNew(page, "root", "Pocket");
    await listed(page, "Stories").filter({ hasText: "Pocket" }).tap();
    await expect(focusedNode(page, "Pocket")).toBeVisible({ timeout: 15_000 });
    await placeNew(page, "leaf", "First");
    await placeNew(page, "leaf", "Second");
    await expect.poll(() => namesUnder(page)).toEqual(["Second", "First"]);

    await fieldOf(page, "Text", "First").pressSequentially("Small screens write too.");
    await page.getByRole("button", { name: "Drag First", exact: true }).tap();
    await page.getByRole("button", { name: "Place here", exact: true }).first().tap();
    await expect.poll(() => namesUnder(page)).toEqual(["First", "Second"]);
    expect(await page.locator("html").evaluate((root) => root.scrollWidth - root.clientWidth)).toBeLessThanOrEqual(0);
    await waitForSaved(page);
    await page.reload();
    await expect(fieldOf(page, "Text", "First")).toHaveText("Small screens write too.", { timeout: 15_000 });
    expect(await namesUnder(page)).toEqual(["First", "Second"]);
  });
});
