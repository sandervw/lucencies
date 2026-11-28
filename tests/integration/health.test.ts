import { env as environment } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import app from "../../src/api/index";

describe("GET /api/health", () => {
  it("answers ok after reading D1", async () => {
    const response = await app.request("/api/health", {}, environment);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
