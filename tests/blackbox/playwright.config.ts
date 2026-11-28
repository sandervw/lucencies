import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run against a pull request Preview instead.
const previewUrl = process.env.BASE_URL;
const baseURL = previewUrl ?? "http://localhost:5173";
const isCi = process.env.CI !== undefined;

/** Black-box specs, one per use case, on desktop and phone. */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: isCi ? "github" : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer:
    previewUrl === undefined
      ? { command: "npm run dev", url: baseURL, reuseExistingServer: !isCi, timeout: 120_000 }
      : undefined,
});
