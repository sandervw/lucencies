import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run against a pull request Preview instead.
const previewUrl = process.env.BASE_URL;
const LOCAL_PORT = 4173;
const baseURL = previewUrl ?? `http://localhost:${LOCAL_PORT}`;
const isContinuousIntegration = process.env.CI !== undefined;

/** Browser walk-throughs, one per area, against the built app. */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: isContinuousIntegration,
  retries: isContinuousIntegration ? 1 : 0,
  workers: isContinuousIntegration ? 4 : undefined,
  // The 90-second limit is the CEO's; make tests faster instead.
  globalTimeout: 90_000,
  reporter: isContinuousIntegration ? "github" : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /Phone:/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /Phone:/ },
  ],
  webServer:
    previewUrl === undefined
      ? { command: `npm run build && npx vite preview --port ${LOCAL_PORT} --strictPort`, cwd: "../..", url: baseURL, timeout: 120_000 }
      : undefined,
});
