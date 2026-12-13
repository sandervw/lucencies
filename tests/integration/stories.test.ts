import { describe, expect, it } from "vitest";

import type { Tree, TreeSummary } from "../../src/core/trees/index";
import { fileNode, templateFileText, type FileNode } from "../template-files";
import { verifiedWriter } from "./auth-requests";
import {
  addNode,
  loadTree,
  makeTree,
  sendEdit,
  storedNodeCount,
  storedWordCount,
  treeRequest,
  wordsOf,
} from "./tree-requests";

const beats = (act: string): FileNode[] => ["Open", "Turn", "Close"].map((beat) => fileNode(`${act} ${beat}`));

// Thirteen Nodes, so a copy needs more than one insert statement.
const THREE_ACTS_FILE = templateFileText(
  fileNode("Three Acts", [
    { ...fileNode("Act One", beats("One"), "Set the stage."), wordWeight: 40 },
    fileNode("Act Two", beats("Two")),
    fileNode("Act Three", beats("Three")),
  ]),
);

const startStory = (cookie: string, name: string) => makeTree(cookie, { from: "blank", kind: "story", name });

const importActs = (cookie: string) =>
  makeTree(cookie, { from: "file", kind: "template", fileName: "acts.json", text: THREE_ACTS_FILE });

const writeText = (cookie: string, treeId: string, nodeId: string, wordCount: number) =>
  sendEdit(cookie, treeId, { type: "setText", nodeId, text: wordsOf(wordCount) });

async function listedStories(cookie: string, list: "active" | "archived"): Promise<TreeSummary[]> {
  const response = await treeRequest(cookie, "GET", `?kind=story&archived=${list === "archived"}`);
  return ((await response.json()) as { trees: TreeSummary[] }).trees;
}

async function listedIds(cookie: string, list: "active" | "archived"): Promise<string[]> {
  return (await listedStories(cookie, list)).map((summary) => summary.id);
}

async function isListedDone(cookie: string, storyId: string): Promise<boolean | undefined> {
  return (await listedStories(cookie, "active")).find((summary) => summary.id === storyId)?.isDone;
}

describe("Stories", () => {
  it("keeps the Story's word count through every Edit (UC-30, UC-31)", async () => {
    const { cookie } = await verifiedWriter("story-words");
    const story = await startStory(cookie, "Counted");
    const branch = await addNode(cookie, story.id, story.root.id, "Part");
    const first = await addNode(cookie, story.id, branch, "First");
    const second = await addNode(cookie, story.id, story.root.id, "Second");

    await writeText(cookie, story.id, first, 20);
    await writeText(cookie, story.id, second, 5);
    expect(await storedWordCount(story.id)).toBe(25);
    const child = await addNode(cookie, story.id, first, "Child");
    expect(await storedWordCount(story.id)).toBe(5);
    await sendEdit(cookie, story.id, { type: "remove", nodeId: child });
    expect(await storedWordCount(story.id)).toBe(25);
    await sendEdit(cookie, story.id, { type: "move", nodeId: second, parentId: branch, position: 0 });
    expect(await storedWordCount(story.id)).toBe(25);
    await sendEdit(cookie, story.id, { type: "remove", nodeId: first });
    expect(await storedWordCount(story.id)).toBe(5);

    const stored = await loadTree(cookie, story.id);
    expect(stored.root.children[0]?.children[0]).toMatchObject({ name: "Second", text: wordsOf(5), wordCount: 5 });
    const listed = await (await treeRequest(cookie, "GET", "?kind=story")).json();
    expect(listed).toMatchObject({ trees: [{ id: story.id, wordCount: 5 }] });
  });

  it("lists a Story as Done only while every Leaf is (UC-29)", async () => {
    const { cookie } = await verifiedWriter("story-done");
    const story = await startStory(cookie, "Ticked");
    expect(await isListedDone(cookie, story.id)).toBe(false);
    const branch = await addNode(cookie, story.id, story.root.id, "Part");
    const first = await addNode(cookie, story.id, branch, "First");
    const second = await addNode(cookie, story.id, branch, "Second");
    await sendEdit(cookie, story.id, { type: "setDone", nodeId: first, done: true });
    expect(await isListedDone(cookie, story.id)).toBe(false);
    await sendEdit(cookie, story.id, { type: "setDone", nodeId: second, done: true });
    expect(await isListedDone(cookie, story.id)).toBe(true);
  });

  it("stops words past a Leaf's Room (UC-26, UC-27, UC-28)", async () => {
    const { cookie } = await verifiedWriter("hard-stop");
    const shared = await startStory(cookie, "Shared");
    const branch = await addNode(cookie, shared.id, shared.root.id, "Branch");
    const first = await addNode(cookie, shared.id, branch, "First");
    const second = await addNode(cookie, shared.id, branch, "Second");
    await sendEdit(cookie, shared.id, { type: "setWordLimit", wordLimit: 10 });
    const over = await startStory(cookie, "Over");
    const leaf = await addNode(cookie, over.id, over.root.id, "Leaf");
    await sendEdit(cookie, over.id, { type: "setWordLimit", wordLimit: 30 });

    const sharedStatuses = [
      (await writeText(cookie, shared.id, first, 6)).status,
      (await writeText(cookie, shared.id, second, 5)).status,
      (await writeText(cookie, shared.id, second, 4)).status,
    ];
    const pastLimit = await writeText(cookie, over.id, leaf, 31);
    const overStatuses = [
      (await writeText(cookie, over.id, leaf, 20)).status,
      (await sendEdit(cookie, over.id, { type: "setWordLimit", wordLimit: 10 })).status,
      (await writeText(cookie, over.id, leaf, 21)).status,
      (await writeText(cookie, over.id, leaf, 19)).status,
      (await writeText(cookie, over.id, leaf, 20)).status,
    ];

    expect(sharedStatuses).toEqual([204, 422, 204]);
    expect(await pastLimit.json()).toEqual({
      error: { code: "refused", message: "This leaf has no room for those words. Delete some first." },
    });
    expect(overStatuses).toEqual([204, 204, 422, 204, 422]);
    expect([await storedWordCount(shared.id), await storedWordCount(over.id)]).toEqual([10, 19]);
  });

  it("starts a Story from a Template and adds a Template to a Story (UC-19, UC-21, UC-23)", async () => {
    const { cookie } = await verifiedWriter("templates");
    const template = await importActs(cookie);
    const novel = await startStory(cookie, "Novel");
    const chapter = await addNode(cookie, novel.id, novel.root.id, "Chapter");
    await writeText(cookie, novel.id, chapter, 3);
    await sendEdit(cookie, novel.id, { type: "setDone", nodeId: chapter, done: true });

    const actOneId = template.root.children[0]?.id ?? "";

    const started = await makeTree(cookie, { from: "template", templateId: template.id });
    const added = await treeRequest(cookie, "POST", `/${novel.id}/template-copies`, {
      parentId: chapter,
      templateId: template.id,
      templateNodeId: actOneId,
    });
    const shelf = (await (await treeRequest(cookie, "GET", "/template-branches")).json()) as {
      branches: { nodeId: string; name: string }[];
    };

    const story = await loadTree(cookie, started.id);
    expect(story).toMatchObject({ kind: "story", root: { name: "Three Acts" } });
    expect(story.root.children[0]).toMatchObject({ name: "Act One", text: "Set the stage.", wordWeight: 40 });
    const blankLeaves = story.root.children.flatMap((act) => act.children.flatMap((beat) => beat.children));
    expect(blankLeaves).toHaveLength(9);
    expect(blankLeaves.every((blank) => blank.name === "Untitled" && blank.text === "")).toBe(true);
    expect([await storedNodeCount(story.id), await storedWordCount(story.id)]).toEqual([22, 0]);
    expect(added.status).toBe(204);
    const novelAfter = await loadTree(cookie, novel.id);
    const chapterAfter = novelAfter.root.children[0];
    expect(chapterAfter).toMatchObject({ name: "Chapter", text: wordsOf(3), done: false });
    expect(chapterAfter?.children[0]).toMatchObject({ name: "Act One", text: "Set the stage." });
    expect([await storedNodeCount(novel.id), await storedWordCount(novel.id)]).toEqual([9, 0]);
    expect(shelf.branches).toHaveLength(12);
    expect(shelf.branches).toContainEqual(expect.objectContaining({ nodeId: actOneId, name: "Act One" }));
    // A deleted Template leaves the Stories started from it whole.
    expect((await treeRequest(cookie, "DELETE", `/${template.id}`)).status).toBe(204);
    expect(await storedNodeCount(story.id)).toBe(22);
  });

  it("keeps the word count right under concurrent saves", async () => {
    const { cookie } = await verifiedWriter("concurrent");
    const story = await startStory(cookie, "Busy");
    const wordCounts = [3, 5, 7, 11, 13];
    const leaves: string[] = [];
    for (const wordCount of wordCounts) {
      leaves.push(await addNode(cookie, story.id, story.root.id, `Leaf ${wordCount}`));
    }

    const responses = await Promise.all(
      leaves.map((leaf, index) => writeText(cookie, story.id, leaf, wordCounts[index] ?? 0)),
    );

    expect(responses.map((response) => response.status)).toEqual([204, 204, 204, 204, 204]);
    expect(await storedWordCount(story.id)).toBe(39);
  });

  it("hides one Writer's Story and Template from another (UC-13)", async () => {
    const owner = await verifiedWriter("story-owner");
    const stranger = await verifiedWriter("story-stranger");
    const ownerTemplate = await importActs(owner.cookie);
    const ownerStory = await startStory(owner.cookie, "Mine");
    const strangerTemplate = await importActs(stranger.cookie);
    const strangerStory = await startStory(stranger.cookie, "Theirs");

    const statuses = [
      (await treeRequest(stranger.cookie, "GET", `/${ownerStory.id}`)).status,
      (await writeText(stranger.cookie, ownerStory.id, ownerStory.root.id, 2)).status,
      (await treeRequest(stranger.cookie, "POST", "", { from: "template", templateId: ownerTemplate.id })).status,
      (
        await treeRequest(stranger.cookie, "POST", `/${strangerStory.id}/template-copies`, {
          parentId: strangerStory.root.id,
          templateId: ownerTemplate.id,
          templateNodeId: ownerTemplate.root.children[0]?.id,
        })
      ).status,
      (
        await treeRequest(stranger.cookie, "POST", `/${ownerStory.id}/template-copies`, {
          parentId: ownerStory.root.id,
          templateId: strangerTemplate.id,
          templateNodeId: strangerTemplate.root.children[0]?.id,
        })
      ).status,
    ];
    const ownerShelf = (await (await treeRequest(owner.cookie, "GET", "/template-branches")).json()) as {
      branches: { templateId: string }[];
    };
    expect(ownerShelf.branches.every((branch) => branch.templateId === ownerTemplate.id)).toBe(true);

    expect(statuses).toEqual([404, 404, 404, 404, 404]);
    expect([await storedNodeCount(ownerStory.id), await storedNodeCount(strangerStory.id)]).toEqual([1, 1]);
    expect(await listedIds(stranger.cookie, "active")).toEqual([strangerStory.id]);
  });

  it("archives a Story and restores it (UC-34, UC-35)", async () => {
    const { cookie } = await verifiedWriter("archive");
    const story: Tree = await startStory(cookie, "Shelved");

    await sendEdit(cookie, story.id, { type: "archive" });
    const whileArchived = [await listedIds(cookie, "active"), await listedIds(cookie, "archived")];
    await sendEdit(cookie, story.id, { type: "restore" });
    const afterRestore = [await listedIds(cookie, "active"), await listedIds(cookie, "archived")];

    expect(whileArchived).toEqual([[], [story.id]]);
    expect(afterRestore).toEqual([[story.id], []]);
    expect((await loadTree(cookie, story.id)).archived).toBe(false);
  });
});
