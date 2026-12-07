// Calls under /api/trees: a Writer's Templates, Stories, and Edits.

import * as validation from "zod";

import { writingCreditedSchema, type WritingBeat } from "../../core/achievements/index";
import {
  templateNodeSchema,
  treeSchema,
  treeSummarySchema,
  type Edit,
  type NewTree,
  type TemplateAdd,
  type TemplateNode,
  type Tree,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import { apiRequest, ignoreBody } from "./request";

const listBody = validation.object({ trees: validation.array(treeSummarySchema) });

/** Which list to fetch: Templates, Stories, or the Archive. */
export type ListName = "templates" | "stories" | "archive";

const LIST_QUERIES: Readonly<Record<ListName, string>> = {
  templates: "kind=template",
  stories: "kind=story",
  archive: "kind=story&archived=true",
};

/** The Writer's Trees in one list, newest first. */
export async function listTrees(list: ListName): Promise<TreeSummary[]> {
  const body = await apiRequest(`/api/trees?${LIST_QUERIES[list]}`, (raw) => listBody.parse(raw));
  return body.trees;
}

const branchesBody = validation.object({ branches: validation.array(templateNodeSchema) });

/** Every Node under the Roots of the Writer's Templates. */
export async function listTemplateBranches(): Promise<TemplateNode[]> {
  const body = await apiRequest("/api/trees/template-branches", (raw) => branchesBody.parse(raw));
  return body.branches;
}

/** Start a Tree: blank, from a Template, or from a file. */
export function createTree(newTree: NewTree): Promise<Tree> {
  return apiRequest("/api/trees", (raw) => treeSchema.parse(raw), { method: "POST", body: newTree });
}

/** One whole Tree; a missing or foreign one throws a 404 ApiError. */
export function getTree(treeId: string): Promise<Tree> {
  return apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, (raw) => treeSchema.parse(raw));
}

/** What a save with a beat earned, and the Story's badges. */
export type WritingCredited = Readonly<validation.infer<typeof writingCreditedSchema>>;

// A save without a beat answers with nothing.
const creditedOrNothing = (raw: unknown): WritingCredited | undefined =>
  raw === null ? undefined : writingCreditedSchema.parse(raw);

/** Send one Edit; a Story's save may carry a beat. */
export function sendEdit(treeId: string, edit: Edit, writingBeat?: WritingBeat): Promise<WritingCredited | undefined> {
  const options = { method: "PATCH", body: edit, writingBeat } as const;
  return apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, creditedOrNothing, options);
}

/** Add from Template: copy a Template Node under a Story's Node. */
export async function sendTemplateAdd(storyId: string, add: TemplateAdd): Promise<void> {
  const path = `/api/trees/${encodeURIComponent(storyId)}/template-copies`;
  await apiRequest(path, ignoreBody, { method: "POST", body: add });
}

/** Delete a Tree and its Nodes. */
export async function deleteTree(treeId: string): Promise<void> {
  await apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, ignoreBody, { method: "DELETE" });
}

/** The address of the list holding Trees of this kind. */
export function listPathOf(kind: TreeKind): string {
  return kind === "story" ? "/stories" : "/templates";
}

/** The address of a Tree's editor. */
export function editorPath(tree: Readonly<{ id: string; kind: TreeKind }>): string {
  return `${listPathOf(tree.kind)}/${tree.id}`;
}
