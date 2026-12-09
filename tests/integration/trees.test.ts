import { env as environment } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { TREE_CAP, treeCapRefusalFor } from "../../src/core/accounts/index";
import { TEXT_BYTE_CAPS, applyEdit, type Edit, type Node } from "../../src/core/trees/index";
import { verifiedWriter } from "./auth-requests";
import { addNode, loadTree, makeTree, sendEdit, storedNodeCount, treeRequest } from "./tree-requests";

type Outline = Readonly<{ name: string; children: readonly Outline[] }>;

const outlineOf = (node: Node): Outline => ({ name: node.name, children: node.children.map(outlineOf) });

const startTemplate = (cookie: string, name: string) => makeTree(cookie, { from: "blank", kind: "template", name });

describe("/api/trees", () => {
  it("needs a session", async () => {
    const response = await treeRequest("", "GET", "?kind=template");

    expect(response.status).toBe(401);
  });

  it("stores every Edit and reads the Tree back", async () => {
    const { cookie } = await verifiedWriter("edits");
    const tree = await startTemplate(cookie, "Hero's Journey");
    const departure = await addNode(cookie, tree.id, tree.root.id, "Departure");
    const ordeal = await addNode(cookie, tree.id, tree.root.id, "Ordeal");
    const call = await addNode(cookie, tree.id, departure, "The Call");
    const cut = await addNode(cookie, tree.id, tree.root.id, "Cut scene");
    await addNode(cookie, tree.id, cut, "Cut beat");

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
    const summary = { id: tree.id, rootId: tree.root.id, name: "The Journey", text: "", kind: "template", wordCount: 0 };
    expect(listed).toMatchObject({ trees: [summary] });
    expect(await storedNodeCount(tree.id)).toBe(4);
  });

  it("refuses an Edit that breaks a rule and stores nothing", async () => {
    const { cookie } = await verifiedWriter("refusals");
    const tree = await startTemplate(cookie, "Deep");
    let deepest = tree.root.id;
    for (const name of ["Two", "Three", "Four", "Five"]) {
      deepest = await addNode(cookie, tree.id, deepest, name);
    }

    const oneTooDeep: Edit = { type: "add", parentId: deepest, nodeId: crypto.randomUUID() };
    const coreAnswer = applyEdit(await loadTree(cookie, tree.id), oneTooDeep);

    const tooDeep = await sendEdit(cookie, tree.id, oneTooDeep);
    const badWeight = await sendEdit(cookie, tree.id, { type: "setWordWeight", nodeId: deepest, wordWeight: 0 });
    const longNote = await sendEdit(cookie, tree.id, { type: "setText", nodeId: deepest, text: "x".repeat(TEXT_BYTE_CAPS.template + 1) });
    const unknownField = await treeRequest(cookie, "PATCH", `/${tree.id}`, { type: "remove", nodeId: deepest, all: true });

    expect(tooDeep.status).toBe(422);
    const { error } = await tooDeep.json<{ error: { code: string; message: string } }>();
    expect(error.code).toBe("refused");
    expect(coreAnswer).toEqual({ ok: false, reason: error.message });
    expect(badWeight.status).toBe(422);
    expect(longNote.status).toBe(422);
    expect(unknownField.status).toBe(400);
    expect(await storedNodeCount(tree.id)).toBe(5);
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
    await addNode(cookie, tree.id, tree.root.id, "Branch");

    const deleted = await treeRequest(cookie, "DELETE", `/${tree.id}`);

    expect(deleted.status).toBe(204);
    expect((await treeRequest(cookie, "GET", `/${tree.id}`)).status).toBe(404);
    expect(await storedNodeCount(tree.id)).toBe(0);
  });

  it("refuses a Template past the Tree cap", async () => {
    const { cookie, email } = await verifiedWriter("cap");
    const insert = environment.DATABASE.prepare(
      `insert into trees (id, owner_id, kind, name, format_version, created_at, updated_at)
       select ?, id, 'template', 'Filler', 1, 0, 0 from user where email = ?`,
    );
    await environment.DATABASE.batch(Array.from({ length: TREE_CAP }, () => insert.bind(crypto.randomUUID(), email)));

    const template = await treeRequest(cookie, "POST", "", { from: "blank", kind: "template", name: "One too many" });
    const story = await treeRequest(cookie, "POST", "", { from: "blank", kind: "story", name: "Still room" });

    expect(template.status).toBe(409);
    expect(await template.json()).toMatchObject({
      error: { code: "tree_cap", message: treeCapRefusalFor("Templates") },
    });
    expect(story.status).toBe(201);
  });
});
