import { env as environment, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import type { Edit, Node, Tree } from "../../src/core/trees/index";
import { ORIGIN, verifiedWriter } from "./auth-requests";

type Outline = Readonly<{ name: string; children: readonly Outline[] }>;

function treeRequest(cookie: string, method: string, path: string, body?: object): Promise<Response> {
  const headers = { cookie, "content-type": "application/json" };
  const sent = body === undefined ? undefined : JSON.stringify(body);
  return exports.default.fetch(new Request(`${ORIGIN}/api/trees${path}`, { method, headers, body: sent }));
}

async function startTemplate(cookie: string, name: string): Promise<Tree> {
  const response = await treeRequest(cookie, "POST", "", { kind: "template", name });
  expect(response.status).toBe(201);
  return response.json();
}

async function sendEdit(cookie: string, treeId: string, edit: Edit): Promise<Response> {
  return treeRequest(cookie, "PATCH", `/${treeId}`, edit);
}

// Adds a branch and names it; returns the new Node's ID.
async function addBranch(cookie: string, treeId: string, parentId: string, name: string): Promise<string> {
  const nodeId = crypto.randomUUID();
  expect((await sendEdit(cookie, treeId, { type: "add", parentId, nodeId })).status).toBe(204);
  expect((await sendEdit(cookie, treeId, { type: "rename", nodeId, name })).status).toBe(204);
  return nodeId;
}

async function loadTree(cookie: string, treeId: string): Promise<Tree> {
  const response = await treeRequest(cookie, "GET", `/${treeId}`);
  expect(response.status).toBe(200);
  return response.json();
}

const outlineOf = (node: Node): Outline => ({ name: node.name, children: node.children.map(outlineOf) });

describe("/api/trees", () => {
  it("needs a session", async () => {
    const response = await treeRequest("", "GET", "?kind=template");

    expect(response.status).toBe(401);
  });

  it("stores every Edit and reads the Tree back", async () => {
    const { cookie } = await verifiedWriter("edits");
    const tree = await startTemplate(cookie, "Hero's Journey");
    const departure = await addBranch(cookie, tree.id, tree.root.id, "Departure");
    const ordeal = await addBranch(cookie, tree.id, tree.root.id, "Ordeal");
    const call = await addBranch(cookie, tree.id, departure, "The Call");
    const cut = await addBranch(cookie, tree.id, tree.root.id, "Cut scene");
    await addBranch(cookie, tree.id, cut, "Cut beat");

    await sendEdit(cookie, tree.id, { type: "setText", nodeId: call, text: "A stranger knocks." });
    await sendEdit(cookie, tree.id, { type: "setWordWeight", nodeId: call, wordWeight: 40 });
    await sendEdit(cookie, tree.id, { type: "move", nodeId: ordeal, parentId: tree.root.id, position: 0 });
    await sendEdit(cookie, tree.id, { type: "move", nodeId: call, parentId: ordeal, position: 0 });
    await sendEdit(cookie, tree.id, { type: "remove", nodeId: cut });
    await sendEdit(cookie, tree.id, { type: "rename", nodeId: tree.root.id, name: "The Journey" });

    const stored = await loadTree(cookie, tree.id);
    expect(outlineOf(stored.root)).toEqual({
      name: "The Journey",
      children: [
        { name: "Ordeal", children: [{ name: "The Call", children: [] }] },
        { name: "Departure", children: [] },
      ],
    });
    expect(stored.root.children[0]?.children[0]).toMatchObject({ text: "A stranger knocks.", wordWeight: 40 });
    const listed = await (await treeRequest(cookie, "GET", "?kind=template")).json();
    expect(listed).toMatchObject({ trees: [{ id: tree.id, name: "The Journey", kind: "template" }] });
    const rowCount = await environment.DATABASE.prepare("select count(*) as stored from nodes where tree_id = ?")
      .bind(tree.id)
      .first();
    expect(rowCount).toEqual({ stored: 4 });
  });

  it("refuses an Edit that breaks a rule and stores nothing", async () => {
    const { cookie } = await verifiedWriter("refusals");
    const tree = await startTemplate(cookie, "Deep");
    let deepest = tree.root.id;
    for (const name of ["Two", "Three", "Four", "Five"]) {
      deepest = await addBranch(cookie, tree.id, deepest, name);
    }

    const tooDeep = await sendEdit(cookie, tree.id, { type: "add", parentId: deepest, nodeId: crypto.randomUUID() });
    const badWeight = await sendEdit(cookie, tree.id, { type: "setWordWeight", nodeId: deepest, wordWeight: 0 });
    const longNote = await sendEdit(cookie, tree.id, { type: "setText", nodeId: deepest, text: "x".repeat(4097) });
    const unknownField = await treeRequest(cookie, "PATCH", `/${tree.id}`, { type: "remove", nodeId: deepest, all: true });

    expect(tooDeep.status).toBe(422);
    expect(await tooDeep.json()).toEqual({ error: { code: "refused", message: "A Template goes down to five levels." } });
    expect(badWeight.status).toBe(422);
    expect(longNote.status).toBe(422);
    expect(unknownField.status).toBe(400);
    const rowCount = await environment.DATABASE.prepare("select count(*) as stored from nodes where tree_id = ?")
      .bind(tree.id)
      .first();
    expect(rowCount).toEqual({ stored: 5 });
  });

  it("hides one Writer's Tree from another", async () => {
    const owner = await verifiedWriter("owner");
    const stranger = await verifiedWriter("stranger");
    const tree = await startTemplate(owner.cookie, "Private");
    const rename: Edit = { type: "rename", nodeId: tree.root.id, name: "Taken" };

    const read = await treeRequest(stranger.cookie, "GET", `/${tree.id}`);
    const edited = await sendEdit(stranger.cookie, tree.id, rename);
    const deleted = await treeRequest(stranger.cookie, "DELETE", `/${tree.id}`);
    const listed = await (await treeRequest(stranger.cookie, "GET", "?kind=template")).json();

    expect([read.status, edited.status, deleted.status]).toEqual([404, 404, 404]);
    expect(listed).toEqual({ trees: [] });
    expect((await loadTree(owner.cookie, tree.id)).root.name).toBe("Private");
  });

  it("deletes a Tree with its Nodes", async () => {
    const { cookie } = await verifiedWriter("delete");
    const tree = await startTemplate(cookie, "Short-lived");
    await addBranch(cookie, tree.id, tree.root.id, "Branch");

    const deleted = await treeRequest(cookie, "DELETE", `/${tree.id}`);

    expect(deleted.status).toBe(204);
    expect((await treeRequest(cookie, "GET", `/${tree.id}`)).status).toBe(404);
    const rowCount = await environment.DATABASE.prepare("select count(*) as stored from nodes where tree_id = ?")
      .bind(tree.id)
      .first();
    expect(rowCount).toEqual({ stored: 0 });
  });

  it("refuses a Template past the Tree cap", async () => {
    const { cookie, email } = await verifiedWriter("cap");
    const insert = environment.DATABASE.prepare(
      `insert into trees (id, owner_id, kind, name, format_version, created_at, updated_at)
       select ?, id, 'template', 'Filler', 1, 0, 0 from user where email = ?`,
    );
    await environment.DATABASE.batch(Array.from({ length: 200 }, () => insert.bind(crypto.randomUUID(), email)));

    const response = await treeRequest(cookie, "POST", "", { kind: "template", name: "One too many" });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "tree_cap" } });
  });
});
