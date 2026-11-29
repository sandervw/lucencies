// Requests a browser would send to /api/trees, for integration tests.

import { env as environment, exports } from "cloudflare:workers";
import { expect } from "vitest";

import type { Edit, NewTree, Node, Tree } from "../../src/core/trees/index";
import { ORIGIN } from "./auth-requests";

/** A Node's name, text, weight, and children, without IDs or counts. */
export type Shape = Readonly<{ name: string; text: string; wordWeight: number; children: readonly Shape[] }>;

/** Send one request to /api/trees with the Writer's cookie. */
export function treeRequest(cookie: string, method: string, path: string, body?: object): Promise<Response> {
  const headers = { cookie, "content-type": "application/json" };
  const sent = body === undefined ? undefined : JSON.stringify(body);
  return exports.default.fetch(new Request(`${ORIGIN}/api/trees${path}`, { method, headers, body: sent }));
}

/** Make a Tree and expect 201. */
export async function makeTree(cookie: string, start: NewTree): Promise<Tree> {
  const response = await treeRequest(cookie, "POST", "", start);
  expect(response.status).toBe(201);
  return response.json();
}

/** Send one Edit to a Tree. */
export function sendEdit(cookie: string, treeId: string, edit: Edit): Promise<Response> {
  return treeRequest(cookie, "PATCH", `/${treeId}`, edit);
}

/** Add a Node and name it; returns the new Node's ID. */
export async function addNode(cookie: string, treeId: string, parentId: string, name: string): Promise<string> {
  const nodeId = crypto.randomUUID();
  expect((await sendEdit(cookie, treeId, { type: "add", parentId, nodeId })).status).toBe(204);
  expect((await sendEdit(cookie, treeId, { type: "rename", nodeId, name })).status).toBe(204);
  return nodeId;
}

/** Read a whole Tree back and expect 200. */
export async function loadTree(cookie: string, treeId: string): Promise<Tree> {
  const response = await treeRequest(cookie, "GET", `/${treeId}`);
  expect(response.status).toBe(200);
  return response.json();
}

/** A Node as a Shape, to compare Trees made apart. */
export const shapeOf = (node: Node): Shape => ({
  name: node.name,
  text: node.text,
  wordWeight: node.wordWeight,
  children: node.children.map(shapeOf),
});

/** A text holding this many words. */
export const wordsOf = (wordCount: number): string =>
  Array.from({ length: wordCount }, (_, index) => `word${index}`).join(" ");

/** The stored `trees.word_count` of one Tree. */
export async function storedWordCount(treeId: string): Promise<number | undefined> {
  const row = await environment.DATABASE.prepare("select word_count from trees where id = ?")
    .bind(treeId)
    .first<{ word_count: number }>();
  return row?.word_count;
}

/** How many Node rows one Tree stores. */
export async function storedNodeCount(treeId: string): Promise<number | undefined> {
  const row = await environment.DATABASE.prepare("select count(*) as stored from nodes where tree_id = ?")
    .bind(treeId)
    .first<{ stored: number }>();
  return row?.stored;
}
