import { defineConfig } from "drizzle-kit";

/** Drizzle Kit writes D1 migrations from the schema into migrations/. */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
});
