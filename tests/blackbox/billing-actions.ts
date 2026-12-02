import { expect, type Page } from "@playwright/test";
import { importFile } from "./file-actions";
import { words } from "./story-actions";

/** The free plan's allowance, in words. */
export const freeAllowance = 25_000;

/** Opens the Account page from the left sidebar. */
export async function openAccount(page: Page): Promise<void> {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
}

/** Opens the Account page and expects its word total and allowance. */
export async function expectWordTotal(page: Page, total: number, allowance = freeAllowance): Promise<void> {
  await openAccount(page);
  const shown = `${total.toLocaleString("en-US")} of ${allowance.toLocaleString("en-US")} words`;
  await expect(page.getByRole("main").getByText(shown)).toBeVisible();
}

/** Returns a Story file of leaves under one root, holding the words. */
export function storyFile(name: string, wordCount: number): string {
  // A node's text is capped in size, so split the words.
  const partSize = 1000;
  const parts: string[] = [];
  for (let start = 0; start < wordCount; start += partSize) {
    const size = Math.min(partSize, wordCount - start);
    parts.push(`## Part ${parts.length + 1}\n\n${words(size)}\n`);
  }
  return `# ${name}\n\n${parts.join("\n")}`;
}

/** Imports a Story file holding the words; waits until listed. */
export async function importWords(page: Page, name: string, wordCount: number): Promise<void> {
  await page.goto("/stories");
  await importFile(page, `${name}.md`, "text/markdown", storyFile(name, wordCount));
  const listed = page.getByRole("list", { name: "Stories", exact: true }).getByRole("link", { name, exact: true });
  await expect(listed).toBeVisible({ timeout: 15_000 });
}

/** Answers checkout with a Stripe address; returns the request bodies. */
export async function stubCheckout(page: Page): Promise<string[]> {
  const requestBodies: string[] = [];
  await page.route("**/api/billing/checkout", async (route) => {
    requestBodies.push(route.request().postData() ?? "");
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_lucencies" } });
  });
  await page.route("https://checkout.stripe.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: "<h1>Stripe Checkout stub</h1>" });
  });
  return requestBodies;
}
