import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { makeTemplate, openDetails, waitForSaved } from "./template-actions";

test("UC-33 Search Templates", async ({ page }) => {
  await signUpAndVerify(page, "uc33");
  await makeTemplate(page, "Hero's Journey");
  await makeTemplate(page, "Three Acts");
  // Node text mentions hero, which search must ignore.
  await openDetails(page, "Three Acts");
  await page.getByRole("textbox", { name: "Text of Three Acts" }).fill("A hero rises");
  await waitForSaved(page);

  await page.goto("/templates");
  const templates = page.getByRole("list", { name: "Templates" });
  const search = page.getByRole("searchbox", { name: "Search Templates" });
  await search.fill("hero");
  await expect(templates.getByRole("link", { name: "Hero's Journey" })).toBeVisible();
  await expect(templates.getByRole("link", { name: "Three Acts" })).toHaveCount(0);
  await search.fill("");
  await expect(templates.getByRole("link", { name: "Hero's Journey" })).toBeVisible();
  await expect(templates.getByRole("link", { name: "Three Acts" })).toBeVisible();
});
