import { expect, test } from "@playwright/test";

// Proves the harness; the first use-case spec replaces it.
test("the app and its API answer", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Lucencies" })).toBeVisible();

  const health = await request.get("/api/health");
  expect(await health.json()).toEqual({ status: "ok" });
});
