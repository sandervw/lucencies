import { Hono } from "hono";

const app = new Hono<{ Bindings: CloudflareBindings }>();

// Reading D1 proves the binding on every deploy and Preview.
app.get("/api/health", async (context) => {
  await context.env.DATABASE.prepare("select 1").run();
  return context.json({ status: "ok" });
});

/** The Worker entry; tests call its request(). */
export default app;
