import { expect, test } from "@playwright/test";
import { fieldOf, importAndOpen, signUpAndVerify, typeInto } from "./actions";

const stripeCheckout = "https://checkout.stripe.com/c/pay/cs_test_lucencies";

/** Returns a Story file of leaves under one root, holding the words. */
function storyFile(wordCount: number): string {
  const parts = Array.from({ length: Math.ceil(wordCount / 1000) }, (_unused, part) => {
    const size = Math.min(1000, wordCount - part * 1000);
    return `## Part ${part + 1}\n\n${Array.from({ length: size }, (_word, index) => `word${index}`).join(" ")}\n`;
  });
  return `# Big\n\n${parts.join("\n")}## Last\n`;
}

test("Billing: the free allowance wall, and choosing a plan", async ({ page }) => {
  await signUpAndVerify(page, "billing");

  await test.step("UC-46 Free allowance wall", async () => {
    await importAndOpen(page, "Stories", { name: "Big.md", text: storyFile(24_998) });
    await typeInto(page, "Last", "one two three");
    const wall = page.getByRole("alert");
    await expect(wall).toContainText("25,000 words");
    await expect(wall.getByRole("link")).toHaveAttribute("href", "/pricing");
    await expect(fieldOf(page, "Text", "Last")).toHaveText("one two");
    await expect(page.getByRole("button", { name: "Export with headings", exact: true })).toBeEnabled();
  });

  await test.step("UC-48, UC-49 Choosing a plan leads to Stripe Checkout", async () => {
    const requestBodies: string[] = [];
    await page.route("**/api/billing/checkout", async (route) => {
      requestBodies.push(route.request().postData() ?? "");
      await route.fulfill({ json: { url: stripeCheckout } });
    });
    await page.route("https://checkout.stripe.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Stripe stub</h1>" }));
    for (const planButton of ["Monthly, $5", "Yearly, $48"]) {
      await page.goto("/pricing");
      await page.getByRole("region", { name: "Paid plan" }).getByRole("button", { name: planButton }).click();
      await expect(page).toHaveURL(stripeCheckout);
    }
    expect(requestBodies).toEqual([expect.stringMatching(/month/i), expect.stringMatching(/year/i)]);
  });
});
