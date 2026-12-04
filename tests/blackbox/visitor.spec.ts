import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { countOf, countWords, textOf, typeInto, words } from "./story-actions";

const sampleRoot = "My First Story";

test("UC-01 Landing page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lucencies");
  const sample = page.getByRole("region", { name: "Sample Story" });
  await expect(sample.getByRole("textbox", { name: "Text of Ending", exact: true })).toBeEditable();
  const menu = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Sign up", "Log in", "Pricing"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  }
});

test("UC-02 Play with the sample", async ({ page }) => {
  await page.goto("/");
  const leaf = textOf(page, "Ending");
  await expect(countOf(page, "Ending")).toHaveText(/^0\s*\/\s*15 words$/);
  await expect(countOf(page, sampleRoot)).toHaveText(/^20\s*\/\s*60 words$/);

  await typeInto(page, "Ending", "word1");
  await expect(countOf(page, "Ending")).toHaveText(/^1\s*\//);
  await expect(countOf(page, sampleRoot)).toHaveText(/^21\s*\//);
  await leaf.pressSequentially(words(15).slice("word1".length), { delay: 40 });
  await expect(countOf(page, "Ending")).toHaveText(/^15\s*\/\s*15 words$/);
  await expect(countOf(page, sampleRoot)).toHaveText(/^35\s*\//);

  await leaf.pressSequentially(" extra more", { delay: 40 });
  const afterRefusal = await leaf.inputValue();
  expect(countWords(afterRefusal)).toBe(15);
  expect(afterRefusal).not.toContain("extra");
  for (let index = afterRefusal.length; index > words(14).length; index -= 1) await leaf.press("Backspace");
  await expect(leaf).toHaveValue(words(14));
  await expect(countOf(page, "Ending")).toHaveText(/^14\s*\//);

  const card = page.getByRole("listitem", { name: "Ending", exact: true });
  const beforeTick = await card.screenshot();
  await page.getByRole("checkbox", { name: "Done: Ending" }).check();
  await expect(page.getByRole("checkbox", { name: "Done: Ending" })).toBeChecked();
  expect((await card.screenshot()).equals(beforeTick)).toBe(false);

  await page.reload();
  await expect(textOf(page, "Ending")).toHaveValue("");
  await expect(countOf(page, "Ending")).toHaveText(/^0\s*\/\s*15 words$/);
  await expect(countOf(page, sampleRoot)).toHaveText(/^20\s*\/\s*60 words$/);
  await expect(page.getByRole("checkbox", { name: "Done: Ending" })).not.toBeChecked();
});

test("UC-03 Keeping needs an account", async ({ page }) => {
  await page.goto("/");
  await typeInto(page, "Ending", "Sample words to keep");
  await page.goto("/stories");
  await expect(page).toHaveURL(/\/(signup|login)$/);

  await signUpAndVerify(page, "uc03");
  await page.goto("/stories");
  await expect(page.getByRole("heading", { name: "Stories" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Stories", exact: true }).getByRole("link")).toHaveCount(0);
});

test("UC-56 Terms and Privacy", async ({ page }) => {
  for (const [link, heading] of [
    ["Terms", /terms/i],
    ["Privacy", /privacy/i],
  ] as const) {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: link, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByRole("main")).toContainText("Lucencies");
  }
});

test("UC-57 Search engines find the public pages", async ({ page, request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.headers()["content-type"]).toContain("text/plain");
  const robotsText = await robots.text();
  expect(robotsText).toMatch(/^Allow: \/$/m);
  const sitemapUrl = /^Sitemap: (\S+)$/m.exec(robotsText)?.[1] ?? "";
  expect(new URL(sitemapUrl).pathname).toBe("/sitemap.xml");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const listed = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1] ?? "").pathname);
  expect(listed).toEqual(["/", "/pricing", "/terms", "/privacy"]);

  const titles = new Set<string>();
  for (const path of listed) {
    await page.goto(path);
    titles.add(await page.title());
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new URL(path, page.url()).href);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  }
  expect(titles.size).toBe(listed.length);

  // Read as a crawler; a browser at Stories moves to log in.
  const stories = await request.get("/stories");
  expect(await stories.text()).toContain('<meta name="robots" content="noindex">');

  const missing = await page.goto("/no-such-page");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});
