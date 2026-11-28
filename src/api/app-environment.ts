// Hono's typing for bindings and per-request values.

/** The signed-in Writer a session guard puts on the context. */
export type SessionWriter = Readonly<{ id: string; email: string }>;

/** Bindings plus the values guards set for later handlers. */
export type AppEnvironment = {
  Bindings: CloudflareBindings;
  Variables: { writer: SessionWriter };
};
