import { expect, type Page, test } from "@playwright/test";
import { countOf, doneTick, fieldOf, typeInto } from "./actions";

const fifteenWords = Array.from({ length: 15 }, (_unused, index) => `word${index + 1}`).join(" ");

/** Opens a public page; expects its own title and canonical address. */
async function openPublicPage(page: Page, path: string, titles: Set<string>): Promise<void> {
  if (new URL(page.url()).pathname !== path) await page.goto(path);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new URL(path, page.url()).href);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  titles.add(await page.title());
}

test("Visitor: landing, sample, pricing, legal pages, search engines", async ({ page, request }) => {
  const titles = new Set<string>();

  await test.step("UC-01 Landing page", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lucencies");
    const menu = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Sign up", "Log in", "Pricing"]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "This Story's badges" }).getByRole("link")).toHaveCount(4);
    expect(await page.evaluate("document.documentElement.scrollHeight - innerHeight")).toBe(0);
    await openPublicPage(page, "/", titles);
  });

  await test.step("UC-02 Play with the sample", async () => {
    const leaf = fieldOf(page, "Text", "Land-ho");
    await expect(countOf(page, "Land-ho")).toHaveText(/^0\s*\/\s*15 words$/);
    await typeInto(page, "Land-ho", `${fifteenWords} extra`);
    await expect(leaf).toHaveText(fifteenWords);
    await expect(countOf(page, "Land-ho")).toHaveText(/^15\s*\/\s*15 words$/);
    await expect(countOf(page, "Sample Story")).toHaveText(/^36\s*\/\s*60 words$/);
    await leaf.press("Control+Backspace");
    await expect(countOf(page, "Land-ho")).toHaveText(/^14\s*\//);

    const card = page.getByRole("listitem", { name: "Land-ho", exact: true });
    const beforeTick = await card.screenshot();
    await doneTick(page, "Land-ho").check();
    expect((await card.screenshot()).equals(beforeTick)).toBe(false);
    await page.reload();
    await expect(countOf(page, "Land-ho")).toHaveText(/^0\s*\/\s*15 words$/);
    await expect(doneTick(page, "Land-ho")).not.toBeChecked();
  });

  await test.step("UC-44 Pricing page", async () => {
    await page.getByRole("link", { name: "Pricing", exact: true }).first().click();
    const free = page.getByRole("region", { name: "Free plan" });
    const paid = page.getByRole("region", { name: "Paid plan" });
    await expect(free).toContainText("25,000 words");
    for (const text of ["2,000,000 words", "$5 a month", "$48 a year"]) await expect(paid).toContainText(text);
    for (const plan of [free, paid]) await expect(plan).toContainText(/export and import: free/i);
    await openPublicPage(page, "/pricing", titles);
  });

  await test.step("UC-56 Terms and Privacy", async () => {
    for (const name of ["Terms", "Privacy"]) {
      await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(name, "i"));
      await expect(page.getByRole("main")).toContainText("Lucencies");
      await openPublicPage(page, `/${name.toLowerCase()}`, titles);
      await page.getByRole("heading", { level: 1 }).click();
      await page.mouse.move(0, 0);
      await page.keyboard.press("PageDown");
      await expect.poll(() => page.evaluate("document.querySelector('main').scrollTop")).toBeGreaterThan(0);
    }
  });

  await test.step("UC-57 Search engines find the public pages", async () => {
    expect(titles.size).toBe(4);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(new URL(/^Sitemap: (\S+)$/m.exec(robots)?.[1] ?? "").pathname).toBe("/sitemap.xml");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1] ?? "").pathname);
    expect(paths).toEqual(["/", "/pricing", "/terms", "/privacy"]);
    // Read as a crawler; a browser at Stories moves to log in.
    expect(await (await request.get("/stories")).text()).toContain('<meta name="robots" content="noindex">');
    const missing = await page.goto("/no-such-page");
    expect(missing?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  });

  await test.step("UC-03 Keeping needs an account", async () => {
    await page.goto("/stories");
    await expect(page).toHaveURL(/\/(signup|login)$/);
  });
});
