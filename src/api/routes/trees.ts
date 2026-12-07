// /api/trees: a Writer's Templates and Stories, each scoped to its Owner.

import { Hono } from "hono";
import * as validation from "zod";

import { mayAddTree, treeCapRefusalFor } from "../../core/accounts/index";
import { templateUsed } from "../../core/achievements/index";
import {
  TREE_KINDS,
  TREE_KIND_NAMES,
  addFromTemplate,
  applyEdit,
  editSchema,
  kindMadeBy,
  newTreeSchema,
  placeOf,
  readStoryFile,
  readTemplateFile,
  startTree,
  storyFromTemplate,
  templateAddSchema,
  type Applied,
  type Edit,
  type NewTree,
  type Refusal,
  type Tree,
} from "../../core/trees/index";
import { NOT_FOUND, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { beatOf, earn, earnFromNewTree, earnFromStored, earnerOf } from "../earning";
import { ceilingRefusal, ceilingsOf, storeNewTree } from "../guards/ceilings";
import { capBodySize, describeIssues, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import {
  countTrees,
  deleteTree,
  listTemplateBranches,
  listTrees,
  loadOutline,
  loadTree,
  saveText,
  saveTree,
} from "../stores/trees";

// A full Node text, JSON-escaped, fits with room to spare.
const BODY_BYTE_CAP = 256 * 1024;
// An imported Story or Template file, JSON-escaped.
const NEW_TREE_BYTE_CAP = 2 * 1024 * 1024;

const listQuery = validation.object({
  kind: validation.enum(TREE_KINDS),
  archived: validation.enum(["true", "false"]).default("false"),
});

const nextId = (): string => crypto.randomUUID();

function wordCountAt(tree: Tree, nodeId: string): number {
  const place = placeOf(tree, nodeId);
  if (place === undefined) {
    throw new Error(`Node ${nodeId} is missing from the edited Tree`);
  }
  return place.node.wordCount;
}

// Save an applied Edit; a refusal when it would pass a ceiling.
async function storeEdit(ownerId: string, database: D1Database, change: Readonly<{ before: Tree; after: Tree; edit: Edit }>) {
  const { before, after, edit } = change;
  const { plan, ceilings } = await ceilingsOf(ownerId, database);
  const now = Date.now();
  const passed =
    edit.type === "setText"
      ? await saveText(ownerId, database, {
          treeId: before.id,
          nodeId: edit.nodeId,
          text: edit.text,
          wordCount: wordCountAt(after, edit.nodeId),
          ceilings,
          now,
        })
      : await saveTree(ownerId, database, { before, after, ceilings, now });
  return ceilingRefusal(plan, passed);
}

// The new Tree, a Refusal, or undefined when the Template is missing.
async function makeTree(ownerId: string, database: D1Database, start: NewTree): Promise<Applied | Refusal | undefined> {
  switch (start.from) {
    case "blank":
      return startTree(start, nextId);
    case "template": {
      const template = await loadTree(ownerId, database, start.templateId);
      return template === undefined ? undefined : storyFromTemplate(template, nextId);
    }
    case "file":
      return start.kind === "story" ? readStoryFile(start, nextId) : readTemplateFile(start.text, nextId);
  }
}

/** Routes mounted at /api/trees. */
export const treeRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const query = listQuery.safeParse(context.req.query());
    if (!query.success) {
      return context.json(apiError("invalid_request", describeIssues(query.error)), 400);
    }
    const wanted = { kind: query.data.kind, archived: query.data.archived === "true" };
    const found = await listTrees(context.get("writer").id, context.env.DATABASE, wanted);
    return context.json({ trees: found });
  })
  .post("/", capBodySize(NEW_TREE_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, newTreeSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const database = context.env.DATABASE;
    const kind = kindMadeBy(body.value);
    if (!mayAddTree(await countTrees(ownerId, database, kind))) {
      return context.json(apiError("tree_cap", treeCapRefusalFor(TREE_KIND_NAMES[kind].many)), 409);
    }
    const made = await makeTree(ownerId, database, body.value);
    if (made === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    if (!made.ok) {
      return context.json(apiError("refused", made.reason), 422);
    }
    const refusal = await storeNewTree(ownerId, database, made.tree);
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    await earnFromNewTree(earnerOf(context), body.value);
    return context.json(made.tree, 201);
  })
  .get("/template-branches", async (context) => {
    const branches = await listTemplateBranches(context.get("writer").id, context.env.DATABASE);
    return context.json({ branches });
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
    const beat = beatOf(context.req.raw);
    if (!beat.ok) {
      return context.json(apiError("invalid_request", `beat: ${beat.reason}`), 400);
    }
    const ownerId = context.get("writer").id;
    const database = context.env.DATABASE;
    const before = await loadOutline(ownerId, database, context.req.param("id"));
    if (before === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    const edit = body.value;
    const applied = applyEdit(before, edit);
    if (!applied.ok) {
      return context.json(apiError("refused", applied.reason), 422);
    }
    const stored = { before, after: applied.tree, edit };
    const refusal = await storeEdit(ownerId, database, stored);
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    const credited = await earnFromStored(earnerOf(context), stored, beat.value);
    return credited === undefined ? context.body(null, 204) : context.json(credited);
  })
  .post("/:id/template-copies", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, templateAddSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const database = context.env.DATABASE;
    const [before, template] = await Promise.all([
      loadOutline(ownerId, database, context.req.param("id")),
      loadTree(ownerId, database, body.value.templateId),
    ]);
    if (before === undefined || template === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    const applied = addFromTemplate(before, template, body.value, nextId);
    if (!applied.ok) {
      return context.json(apiError("refused", applied.reason), 422);
    }
    const { plan, ceilings } = await ceilingsOf(ownerId, database);
    const passed = await saveTree(ownerId, database, { before, after: applied.tree, ceilings, now: Date.now() });
    const refusal = ceilingRefusal(plan, passed);
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    await earn(earnerOf(context), templateUsed);
    return context.body(null, 204);
  })
  .delete("/:id", async (context) => {
    const wasDeleted = await deleteTree(context.get("writer").id, context.env.DATABASE, context.req.param("id"));
    return wasDeleted ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  });
