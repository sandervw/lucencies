import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

/** Integration tests run in workerd with a migrated local D1. */
export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: "./wrangler.jsonc" },
      // Blank secrets force test keys and the local outbox.
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations("./migrations"),
          BETTER_AUTH_SECRET: "",
          RESEND_API_KEY: "",
          TURNSTILE_SECRET_KEY: "",
          // Dummy values; tests stub Stripe's HTTP API.
          STRIPE_SECRET_KEY: "sk_test_stubbed",
          STRIPE_WEBHOOK_SECRET: "whsec_stubbed",
        },
      },
    })),
  ],
  test: {
    include: ["tests/{rules,integration}/**/*.test.ts"],
    setupFiles: ["./tests/integration/apply-migrations.ts"],
  },
});
