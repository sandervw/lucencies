// /api/trees: a Writer's Templates and Stories, each scoped to its Owner.

import { Hono } from "hono";
import * as validation from "zod";

import {
  TREE_CAP,
  addsWords,
  allowanceRefusalFor,
  mayAddTree,
  wordAllowanceFor,
  type Plan,
  type WordChange,
} from "../../core/accounts/index";
import {
  TREE_KINDS,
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
  type TreeKind,
  wordCountOf,
} from "../../core/trees/index";
import { NOT_FOUND, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize, describeIssues, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { getBillingAccount } from "../stores/billing-accounts";
import {
  countTrees,
  deleteTree,
  insertTree,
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

const KIND_NAMES: Readonly<Record<TreeKind, string>> = { template: "Templates", story: "Stories" };

const listQuery = validation.object({
  kind: validation.enum(TREE_KINDS),
  archived: validation.enum(["true", "false"]).default("false"),
});

const nextId = (): string => crypto.randomUUID();

const allowanceRefusal = (plan: Plan) => apiError("word_allowance", allowanceRefusalFor(plan));

// The signed-in Writer's Plan; a missing user row is a server fault.
async function planOf(ownerId: string, database: D1Database): Promise<Plan> {
  const account = await getBillingAccount(ownerId, database);
  if (account === undefined) {
    throw new Error(`Writer ${ownerId} has a session but no user row`);
  }
  return account.plan;
}

// The Plan when a write adds words and must fit the allowance.
async function planIfAddingWords(ownerId: string, database: D1Database, change: WordChange) {
  return addsWords(change) ? planOf(ownerId, database) : undefined;
}

function wordCountAt(tree: Tree, nodeId: string): number {
  const place = placeOf(tree, nodeId);
  if (place === undefined) {
    throw new Error(`Node ${nodeId} is missing from the edited Tree`);
  }
  return place.node.wordCount;
}

// Store a new Tree; an imported Story must fit the Word allowance.
async function storeNewTree(ownerId: string, database: D1Database, start: NewTree, tree: Tree) {
  const words = { before: 0, after: wordCountOf(tree) };
  const plan = start.from === "file" ? await planIfAddingWords(ownerId, database, words) : undefined;
  const wordAllowance = plan === undefined ? undefined : wordAllowanceFor(plan);
  const wasStored = await insertTree(ownerId, database, { tree, wordAllowance, now: Date.now() });
  return wasStored || plan === undefined ? undefined : allowanceRefusal(plan);
}

// Save an applied Edit; one that adds words must fit the allowance.
async function storeEdit(ownerId: string, database: D1Database, change: Readonly<{ before: Tree; after: Tree; edit: Edit }>) {
  const { before, after, edit } = change;
  const plan = await planIfAddingWords(ownerId, database, { before: wordCountOf(before), after: wordCountOf(after) });
  const wordAllowance = plan === undefined ? undefined : wordAllowanceFor(plan);
  const now = Date.now();
  const wasSaved =
    edit.type === "setText"
      ? await saveText(ownerId, database, {
          treeId: before.id,
          nodeId: edit.nodeId,
          text: edit.text,
          wordCount: wordCountAt(after, edit.nodeId),
          wordAllowance,
          now,
        })
      : await saveTree(ownerId, database, { before, after, wordAllowance, now });
  return wasSaved || plan === undefined ? undefined : allowanceRefusal(plan);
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
      const message = `You can keep ${TREE_CAP} ${KIND_NAMES[kind]}. Delete one to add another.`;
      return context.json(apiError("tree_cap", message), 409);
    }
    const made = await makeTree(ownerId, database, body.value);
    if (made === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    if (!made.ok) {
      return context.json(apiError("refused", made.reason), 422);
    }
    const refusal = await storeNewTree(ownerId, database, body.value, made.tree);
    return refusal === undefined ? context.json(made.tree, 201) : context.json(refusal, 422);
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
    const refusal = await storeEdit(ownerId, database, { before, after: applied.tree, edit });
    return refusal === undefined ? context.body(null, 204) : context.json(refusal, 422);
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
    await saveTree(ownerId, database, { before, after: applied.tree, wordAllowance: undefined, now: Date.now() });
    return context.body(null, 204);
  })
  .delete("/:id", async (context) => {
    const wasDeleted = await deleteTree(context.get("writer").id, context.env.DATABASE, context.req.param("id"));
    return wasDeleted ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  });
