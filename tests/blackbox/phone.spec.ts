import { expect, type Page, test } from "@playwright/test";
import {
  cardHandle,
  fieldOf,
  focusedNode,
  landingSpots,
  listed,
  namesUnder,
  newCardGrip,
  newNameField,
  signUpAndVerify,
  waitForSaved,
} from "./actions";

/** Names the create card, taps its grip, and places it first. */
async function placeNew(page: Page, type: "root" | "leaf", name: string): Promise<void> {
  await newNameField(page, type).fill(name);
  await newCardGrip(page, type).tap();
  await landingSpots(page).first().tap();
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
    await cardHandle(page, "First").tap();
    await landingSpots(page).first().tap();
    await expect.poll(() => namesUnder(page)).toEqual(["First", "Second"]);
    expect(await page.locator("html").evaluate((root) => root.scrollWidth - root.clientWidth)).toBeLessThanOrEqual(0);
    await waitForSaved(page);
    await page.reload();
    await expect(fieldOf(page, "Text", "First")).toHaveText("Small screens write too.", { timeout: 15_000 });
    expect(await namesUnder(page)).toEqual(["First", "Second"]);
  });
});
