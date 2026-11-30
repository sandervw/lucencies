import { describe, expect, it } from "vitest";

import { storyFileWithHeadings, templateFileOf } from "../../src/core/trees/index";
import { verifiedWriter } from "./auth-requests";
import { addNode, loadTree, makeTree, sendEdit, shapeOf, storedWordCount, treeRequest } from "./tree-requests";

// A file nested one Level deeper than a Template may go.
const nested = (depth: number): object => ({
  name: `Level ${depth}`,
  text: "",
  wordWeight: 100,
  children: depth === 6 ? [] : [nested(depth + 1)],
});

describe("Story and Template files", () => {
  it("imports an exported Story file as the same Story (UC-39)", async () => {
    const { cookie } = await verifiedWriter("story-file");
    const story = await makeTree(cookie, { from: "blank", kind: "story", name: "Voyage" });
    const part = await addNode(cookie, story.id, story.root.id, "Part One");
    const scene = await addNode(cookie, story.id, part, "Harbour");
    const ending = await addNode(cookie, story.id, story.root.id, "Ending");
    await sendEdit(cookie, story.id, { type: "setText", nodeId: part, text: "A note on the part." });
    await sendEdit(cookie, story.id, { type: "setText", nodeId: scene, text: "Gulls cried.\n\n#1 hit" });
    await sendEdit(cookie, story.id, { type: "setText", nodeId: ending, text: "They came home." });
    const exported = storyFileWithHeadings(await loadTree(cookie, story.id));

    const imported = await makeTree(cookie, { from: "file", kind: "story", fileName: "Voyage.md", text: exported });

    const original = await loadTree(cookie, story.id);
    expect(shapeOf((await loadTree(cookie, imported.id)).root)).toEqual(shapeOf(original.root));
    expect(await storedWordCount(imported.id)).toBe(7);
  });

  it("imports an exported Template file as the same Template (UC-42)", async () => {
    const { cookie } = await verifiedWriter("template-file");
    const template = await makeTree(cookie, { from: "blank", kind: "template", name: "Sonnet" });
    const octave = await addNode(cookie, template.id, template.root.id, "Octave");
    await addNode(cookie, template.id, octave, "Turn");
    await addNode(cookie, template.id, template.root.id, "Sestet");
    await sendEdit(cookie, template.id, { type: "setText", nodeId: octave, text: "Pose the problem." });
    await sendEdit(cookie, template.id, { type: "setWordWeight", nodeId: octave, wordWeight: 60 });
    const original = await loadTree(cookie, template.id);

    const imported = await makeTree(cookie, {
      from: "file",
      kind: "template",
      fileName: "Sonnet.json",
      text: templateFileOf(original),
    });

    expect(imported.kind).toBe("template");
    expect(shapeOf((await loadTree(cookie, imported.id)).root)).toEqual(shapeOf(original.root));
  });

  it("refuses a bad Template file and stores nothing (UC-43)", async () => {
    const { cookie } = await verifiedWriter("bad-file");
    const importTemplate = (text: string) =>
      treeRequest(cookie, "POST", "", { from: "file", kind: "template", fileName: "bad.json", text });

    const prose = await importTemplate("Just some prose.");
    const tooDeep = await importTemplate(JSON.stringify({ formatVersion: 1, root: nested(1) }));

    expect(prose.status).toBe(422);
    expect(await prose.json()).toEqual({
      error: { code: "refused", message: "This file is not JSON, so it is not a Template file." },
    });
    expect(tooDeep.status).toBe(422);
    expect(await tooDeep.json()).toMatchObject({ error: { code: "refused", message: expect.stringContaining("five levels") } });
    expect(await (await treeRequest(cookie, "GET", "?kind=template")).json()).toEqual({ trees: [] });
  });
});
