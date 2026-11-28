// Calls under /api/trees: a Writer's Templates and their Edits.

import * as validation from "zod";

import { treeSchema, treeSummarySchema, type Edit, type Tree, type TreeSummary } from "../../core/trees/index";
import { apiRequest, ignoreBody } from "./request";

const listBody = validation.object({ trees: validation.array(treeSummarySchema) });

/** The Writer's Templates, newest first. */
export async function listTemplates(): Promise<TreeSummary[]> {
  const body = await apiRequest("/api/trees?kind=template", (raw) => listBody.parse(raw));
  return body.trees;
}

/** Start a Template holding only its Root. */
export function createTemplate(name: string): Promise<Tree> {
  const body = { kind: "template", name };
  return apiRequest("/api/trees", (raw) => treeSchema.parse(raw), { method: "POST", body });
}

/** One whole Tree; a missing or foreign one throws a 404 ApiError. */
export function getTree(treeId: string): Promise<Tree> {
  return apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, (raw) => treeSchema.parse(raw));
}

/** Send one Edit the web already applied to its copy. */
export async function sendEdit(treeId: string, edit: Edit): Promise<void> {
  await apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, ignoreBody, { method: "PATCH", body: edit });
}

/** Delete a Tree and its Nodes. */
export async function deleteTree(treeId: string): Promise<void> {
  await apiRequest(`/api/trees/${encodeURIComponent(treeId)}`, ignoreBody, { method: "DELETE" });
}
