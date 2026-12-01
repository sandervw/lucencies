import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run against a pull request Preview instead.
const previewUrl = process.env.BASE_URL;
const baseURL = previewUrl ?? "http://localhost:5173";
const isContinuousIntegration = process.env.CI !== undefined;

/** Black-box specs, one per use case; UC-54 runs on a phone. */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: isContinuousIntegration,
  retries: isContinuousIntegration ? 1 : 0,
  reporter: isContinuousIntegration ? "github" : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /UC-54/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /UC-54/ },
  ],
  webServer:
    previewUrl === undefined
      ? { command: "npm run dev", url: baseURL, reuseExistingServer: !isContinuousIntegration, timeout: 120_000 }
      : undefined,
});
