// /api/trees: a Writer's Templates, each request scoped to its Owner.

import { Hono } from "hono";
import * as validation from "zod";

import { TREE_CAP, mayAddTree } from "../../core/accounts/index";
import { TREE_KINDS, applyEdit, editSchema, newTreeSchema, startTree } from "../../core/trees/index";
import { NOT_FOUND, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize, describeIssues, parseBody } from "../guards/request-body";
import { limitTreeRequests, requireSession } from "../guards/session";
import { countTrees, deleteTree, insertTree, listTrees, loadOutline, loadTree, saveEdit } from "../stores/trees";

// A full Node text, JSON-escaped, fits with room to spare.
const BODY_BYTE_CAP = 256 * 1024;

const listQuery = validation.object({
  kind: validation.enum(TREE_KINDS),
  archived: validation.enum(["true", "false"]).default("false"),
});

/** Routes mounted at /api/trees. */
export const treeRoutes = new Hono<AppEnvironment>()
  .use(requireSession, limitTreeRequests)
  .get("/", async (context) => {
    const query = listQuery.safeParse(context.req.query());
    if (!query.success) {
      return context.json(apiError("invalid_request", describeIssues(query.error)), 400);
    }
    const wanted = { kind: query.data.kind, archived: query.data.archived === "true" };
    const found = await listTrees(context.get("writer").id, context.env.DATABASE, wanted);
    return context.json({ trees: found });
  })
  .post("/", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, newTreeSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const started = startTree({ treeId: crypto.randomUUID(), rootId: crypto.randomUUID(), ...body.value });
    if (!started.ok) {
      return context.json(apiError("refused", started.reason), 422);
    }
    if (!mayAddTree(await countTrees(ownerId, context.env.DATABASE, body.value.kind))) {
      return context.json(apiError("tree_cap", `You can keep ${TREE_CAP} Templates. Delete one to add another.`), 409);
    }
    await insertTree(ownerId, context.env.DATABASE, started.tree, Date.now());
    return context.json(started.tree, 201);
  })
  .get("/:id", async (context) => {
    const tree = await loadTree(context.get("writer").id, context.env.DATABASE, context.req.param("id"));
    return tree === undefined ? context.json(NOT_FOUND, 404) : context.json(tree);
  })
  .patch("/:id", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, editSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const before = await loadOutline(ownerId, context.env.DATABASE, context.req.param("id"));
    if (before === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    const applied = applyEdit(before, body.value);
    if (!applied.ok) {
      return context.json(apiError("refused", applied.reason), 422);
    }
    await saveEdit(ownerId, context.env.DATABASE, { before, after: applied.tree, edit: body.value, now: Date.now() });
    return context.body(null, 204);
  })
  .delete("/:id", async (context) => {
    const wasDeleted = await deleteTree(context.get("writer").id, context.env.DATABASE, context.req.param("id"));
    return wasDeleted ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  });
