import { expect, type Page, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { expectWordTotal, freeAllowance, importWords, storyFile, stubCheckout } from "./billing-actions";
import { downloadFrom, importFile, writeText } from "./file-actions";
import { addLeaf, countWords, makeStory, pressArchiveIcon, startStoryFromTemplate, textOf, typeInto, words } from "./story-actions";
import { makeTemplate, openTree, waitForSaved } from "./template-actions";

const stripeCheckout = "https://checkout.stripe.com/c/pay/cs_test_lucencies";

/** Chooses a plan on Pricing; expects to land on Stripe Checkout. */
async function choosePlan(page: Page, planButton: string): Promise<string[]> {
  const requestBodies = await stubCheckout(page);
  await page.goto("/pricing");
  await page.getByRole("region", { name: "Paid plan" }).getByRole("button", { name: planButton }).click();
  await expect(page).toHaveURL(stripeCheckout);
  await expect(page.getByRole("heading", { name: "Stripe Checkout stub" })).toBeVisible();
  return requestBodies;
}

test("UC-44 Pricing page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Pricing", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Pricing", level: 1 })).toBeVisible();
  const free = page.getByRole("region", { name: "Free plan" });
  const paid = page.getByRole("region", { name: "Paid plan" });
  await expect(free).toContainText("25,000 words");
  await expect(paid).toContainText("2,000,000 words");
  await expect(paid).toContainText("$5 a month");
  await expect(paid).toContainText("$48 a year");
  for (const plan of [free, paid]) await expect(plan).toContainText(/export and import: free/i);
});

test("UC-45 Word total", async ({ page }) => {
  await signUpAndVerify(page, "uc45");
  await importWords(page, "Kept", 7);
  await importWords(page, "Shelved", 5);
  await openTree(page, "Stories", "Shelved");
  await pressArchiveIcon(page, "Archive");

  await expectWordTotal(page, 12);
  await expect(page.getByRole("main")).toContainText(/free plan/i);
});

test("UC-46 Free allowance wall", async ({ page }) => {
  await signUpAndVerify(page, "uc46");
  await importWords(page, "Big", freeAllowance - 10);
  await makeStory(page, "Small");
  await addLeaf(page, "Small", "Scene");

  await typeInto(page, "Scene", words(15));
  const wall = page.getByRole("alert");
  await expect(wall).toContainText("25,000 words");
  await expect(wall.getByRole("link")).toHaveAttribute("href", "/pricing");
  const kept = await textOf(page, "Scene").inputValue();
  expect(countWords(kept)).toBe(10);
  expect(kept).not.toContain("word11");
  await textOf(page, "Scene").blur();
  await waitForSaved(page);

  const file = await downloadFrom(page, "Export with headings");
  expect(file.name).toBe("Small.md");
  expect(file.text).toContain(words(10));
  await expectWordTotal(page, freeAllowance);
});

test("UC-47 Allowance on import and Templates", async ({ page }) => {
  await signUpAndVerify(page, "uc47");
  await importWords(page, "Full", freeAllowance);
  const stories = page.getByRole("list", { name: "Stories", exact: true }).getByRole("link");
  await expect(stories).toHaveCount(1);

  await importFile(page, "Extra.md", "text/markdown", storyFile("Extra", 100));
  await expect(page.getByRole("alert")).toContainText("25,000 words");
  await page.reload();
  await expect(stories).toHaveCount(1);

  await makeTemplate(page, "Plan");
  await writeText(page, "Plan", words(100));
  await waitForSaved(page);
  await startStoryFromTemplate(page, "Plan");
  await page.goto("/stories");
  await expect(stories).toHaveCount(2);
  await expectWordTotal(page, freeAllowance);
});

test("UC-48 Upgrade", async ({ page }) => {
  await signUpAndVerify(page, "uc48");
  const requestBodies = await choosePlan(page, "Monthly, $5");
  expect(requestBodies.join()).toMatch(/month/i);
});

test("UC-49 Upgrade yearly", async ({ page }) => {
  await signUpAndVerify(page, "uc49");
  const requestBodies = await choosePlan(page, "Yearly, $48");
  expect(requestBodies.join()).toMatch(/year/i);
});
