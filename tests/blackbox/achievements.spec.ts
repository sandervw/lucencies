import { expect, test } from "@playwright/test";
import { achievement, expectEarned, openAchievements } from "./achievement-actions";
import { bin, confirmDelete, dragFromList, fieldOf, importAndOpen, listed, openNode, signUpAndVerify, waitForSaved } from "./actions";

test("Achievements: the page, typed words, the notice, a deleted Story", async ({ page }) => {
  await signUpAndVerify(page, "achievements");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const category = (name: string) => page.getByRole("main").getByRole("region", { name, exact: true });
  const link = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Achievements", exact: true });
  const notice = page.getByRole("status").getByRole("link", { name: /Achievement earned First word\b/ });

  await test.step("UC-72 The Achievements page", async () => {
    await page.goto("/stories");
    await openAchievements(page);
    const names = ["Writing time", "Reading time", "Words", "Stories", "Templates", "Social"];
    await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(names);
    await expect(category("Writing time")).toContainText("Because nothing is more precious than time.");
    await expect(category("Writing time")).toContainText("No time yet");
    await expect(category("Words")).toContainText("No words typed yet");
    for (const text of ["1 minute of Writing time", "Common"]) await expect(achievement(page, "Moment")).toContainText(text);
    await expect(page.getByRole("main")).not.toContainText("Earned");
    await expect(achievement(page, "???").first()).toContainText("Hidden achievement");
    await expect(achievement(page, "???").first()).not.toContainText(/Common|Uncommon|Rare|Legendary/);
    await expect(achievement(page, "Seedling")).toHaveText("Seedling" + "Type 100 words in a Story");
  });

  await test.step("UC-74 A paste earns no words", async () => {
    await importAndOpen(page, "Stories", { name: "Tale.md", text: "# Tale\n\n## Scene\n" });
    await openNode(page, "Scene");
    await fieldOf(page, "Text", "Scene").click();
    await page.evaluate('navigator.clipboard.writeText("twenty pasted words would earn nothing at all ")');
    await page.keyboard.press("Control+V");
    await expect(fieldOf(page, "Text", "Scene")).toContainText("pasted words");
  });

  await test.step("UC-73, UC-79 Earn the first word; a name counts too", async () => {
    await page.keyboard.type("lighthouse keeper ", { delay: 100 });
    const name = fieldOf(page, "Name", "Scene");
    await name.press("End");
    await name.pressSequentially(" harbour", { delay: 100 });
    await expect(link).toHaveClass(/marked/);
    await expect(notice).toHaveCount(0);
    await name.blur();
    await expect(notice).toBeVisible();
    await waitForSaved(page);
    await openAchievements(page);
    await expectEarned(page, ["First word", "Once upon a time"]);
    await expect(category("Words")).toContainText("3 words typed");
    await expect(category("Writing time")).not.toContainText("No time yet");
  });

  await test.step("UC-82 Deleting a Story keeps achievements", async () => {
    await page.goto("/stories");
    await dragFromList(page, "Tale", bin(page));
    await confirmDelete(page, "Tale");
    await expect(listed(page, "Stories")).toHaveCount(0);
    await openAchievements(page);
    await expectEarned(page, ["First word"]);
    await expect(category("Words")).toContainText("3 words typed");
  });
});
