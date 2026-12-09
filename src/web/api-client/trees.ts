// Calls under /api/trees: a Writer's Templates, Stories, and Edits.

import * as validation from "zod";

import { writingCreditedSchema, type WritingBeat } from "../../core/achievements/index";
import { treePagePath, type TreeListPath } from "../../core/site/index";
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

// The address of one Tree's calls.
const treePath = (treeId: string): string => `/api/trees/${encodeURIComponent(treeId)}`;

const listBody = validation.object({ trees: validation.array(treeSummarySchema) });

/** Which list to fetch: Templates, Stories, or the Archive. */
export type ListName = "templates" | "stories" | "archive";

/** What each list holds: a kind of Tree, archived or current. */
export const LIST_CONTENTS: Readonly<Record<ListName, Pick<Tree, "kind" | "archived">>> = {
  templates: { kind: "template", archived: false },
  stories: { kind: "story", archived: false },
  archive: { kind: "story", archived: true },
};

/** The Writer's Trees in one list, newest first. */
export async function listTrees(list: ListName): Promise<TreeSummary[]> {
  const { kind, archived } = LIST_CONTENTS[list];
  const query = `kind=${kind}${archived ? "&archived=true" : ""}`;
  const body = await apiRequest(`/api/trees?${query}`, (raw) => listBody.parse(raw));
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
  return apiRequest(treePath(treeId), (raw) => treeSchema.parse(raw));
}

/** What a save with a beat earned, and the Story's badges. */
export type WritingCredited = Readonly<validation.infer<typeof writingCreditedSchema>>;

// A save without a beat answers with nothing.
const creditedOrNothing = (raw: unknown): WritingCredited | undefined =>
  raw === null ? undefined : writingCreditedSchema.parse(raw);

/** Send one Edit; a Story's save may carry a beat. */
export function sendEdit(treeId: string, edit: Edit, writingBeat?: WritingBeat): Promise<WritingCredited | undefined> {
  const options = { method: "PATCH", body: edit, writingBeat } as const;
  return apiRequest(treePath(treeId), creditedOrNothing, options);
}

/** Add from Template: copy a Template Node under a Story's Node. */
export async function sendTemplateAdd(storyId: string, add: TemplateAdd): Promise<void> {
  const path = `${treePath(storyId)}/template-copies`;
  await apiRequest(path, ignoreBody, { method: "POST", body: add });
}

/** Delete a Tree and its Nodes. */
export async function deleteTree(treeId: string): Promise<void> {
  await apiRequest(treePath(treeId), ignoreBody, { method: "DELETE" });
}

/** The address of the list holding Trees of this kind. */
export function listPathOf(kind: TreeKind): TreeListPath {
  return kind === "story" ? "/stories" : "/templates";
}

/** The address of a Tree's editor. */
export function editorPath(tree: Readonly<{ id: string; kind: TreeKind }>): string {
  return treePagePath({ list: listPathOf(tree.kind), treeId: tree.id });
}

/** The address part that puts a Node in focus. */
export const focusAddress = (nodeId: string): string => `#${nodeId}`;
