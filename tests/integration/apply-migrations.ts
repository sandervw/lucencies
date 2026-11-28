// Applies the D1 migrations before each integration test file.

import { applyD1Migrations } from "cloudflare:test";
import { env as environment } from "cloudflare:workers";

await applyD1Migrations(environment.DATABASE, environment.TEST_MIGRATIONS);
