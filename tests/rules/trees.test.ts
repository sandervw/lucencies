import { describe, expect, it } from "vitest";

import {
  applyEdit,
  blocksOf,
  countWords,
  fileNameOf,
  readStoryFile,
  readTemplateFile,
  storyFileTextOnly,
  storyFileWithHeadings,
  talliesOf,
  textOf,
  type Applied,
  type Edit,
  type Node,
  type Refusal,
  type Tree,
} from "../../src/core/trees/index";

type NodeChange = Edit extends infer One ? (One extends { nodeId: string } ? Omit<One, "nodeId"> : never) : never;

const nextId = (): string => crypto.randomUUID();

const treeOf = (result: Applied | Refusal): Tree => {
  if (!result.ok) throw new Error(result.reason);
  return result.tree;
};

// A Story read from Markdown, one Node per heading.
const storyOf = (text: string, fileName = "Tale.md"): Tree => treeOf(readStoryFile({ fileName, text }, nextId));

// Headings nested one under the other: L1, L2, and so on.
const nestedStory = (levels: number): Tree =>
  storyOf(Array.from({ length: levels }, (_, index) => `${"#".repeat(index + 1)} L${index + 1}`).join("\n"));

const nestedFileNode = (level: number, deepest: number): object => ({
  name: `L${level}`,
  text: "",
  wordWeight: 100,
  children: level === deepest ? [] : [nestedFileNode(level + 1, deepest)],
});

const nodesNamed = (node: Node, name: string): Node[] => [
  ...(node.name === name ? [node] : []),
  ...node.children.flatMap((child) => nodesNamed(child, name)),
];

const idOf = (tree: Tree, name: string): string => {
  const [found] = nodesNamed(tree.root, name);
  if (found === undefined) throw new Error(`No node is named ${name}`);
  return found.id;
};

const change = (tree: Tree, name: string, nodeChange: NodeChange): Applied | Refusal =>
  applyEdit(tree, { ...nodeChange, nodeId: idOf(tree, name) } as Edit);

const tallyOf = (tree: Tree, name: string) => talliesOf(tree).get(idOf(tree, name));

const addUnder = (tree: Tree, name: string): Applied | Refusal =>
  applyEdit(tree, { type: "add", parentId: idOf(tree, name), nodeId: nextId() });

// A Node text as tagged lines, one string per Block.
const shownAs = (text: string): string[] =>
  blocksOf(text).map((block) => {
    const lines = block.lines.map((line) =>
      line.map((span) => `${span.isBold ? "<b>" : ""}${span.isItalic ? "<i>" : ""}${span.text}`).join("|"),
    );
    return `${block.kind}: ${lines.join(" / ")}`;
  });

const FIVE_LEVELS = "A Template goes down to five levels.";

const TALE = "# Tale\n\nOpening notes\n\n## Part\n\nPart notes\n\n### Scene\n\nAlpha beta gamma\n\n## Ending\n\nThe end\n";

describe("Tree rules", () => {
  it("UC-20 stops a Template at five levels and a Story at six", () => {
    const template = treeOf(readTemplateFile(JSON.stringify({ formatVersion: 1, root: nestedFileNode(1, 5) }), nextId));
    const story = nestedStory(6);

    expect(addUnder(template, "L4").ok).toBe(true);
    expect(addUnder(template, "L5")).toEqual({ ok: false, reason: FIVE_LEVELS });
    expect(addUnder(story, "L5").ok).toBe(true);
    expect(addUnder(story, "L6")).toEqual({ ok: false, reason: "A Story goes down to six levels." });
  });

  it.each([
    ["prose", "Just some prose.", "This file is not JSON, so it is not a Template file."],
    [
      "six levels",
      JSON.stringify({ formatVersion: 1, root: nestedFileNode(1, 6) }),
      `${FIVE_LEVELS} (at root${".children.0".repeat(4)}.children)`,
    ],
  ])("UC-43 refuses a Template file of %s", (_, text, reason) => {
    expect(readTemplateFile(text, nextId)).toEqual({ ok: false, reason });
  });

  it.each([0, 101, 2.5, Number.NaN])("UC-16 refuses a word weight of %s", (wordWeight) => {
    const refusal = change(storyOf(TALE), "Part", { type: "setWordWeight", wordWeight });

    expect(refusal).toEqual({ ok: false, reason: "A word weight is a whole number from 1 to 100." });
  });

  it("UC-24, UC-94 gives each Node its weight's share of the limit above it", () => {
    const story = storyOf("# Tale\n## Act One\n### Scene\n### Coda\n## Act Two\n### End");
    const weights: [string, number][] = [["Act One", 60], ["Act Two", 40], ["Scene", 30]];
    const limited = treeOf(applyEdit(story, { type: "setWordLimit", wordLimit: 1000 }));
    const weighted = weights.reduce(
      (tree, [name, wordWeight]) => treeOf(change(tree, name, { type: "setWordWeight", wordWeight })),
      limited,
    );

    const limits = ["Tale", "Act One", "Act Two", "Scene", "Coda", "End"].map((name) => tallyOf(weighted, name)?.wordLimit);
    expect(limits).toEqual([1000, 600, 400, 180, 600, 400]);
  });

  it("UC-29 shows a Branch done only while every Leaf under it is", () => {
    const story = storyOf("# Tale\n## Act\n### One\n### Two\n## Coda");
    const tick = (tree: Tree, name: string): Tree => treeOf(change(tree, name, { type: "setDone", done: true }));
    const one = tick(story, "One");
    const both = tick(one, "Two");
    const all = tick(both, "Coda");
    const unticked = treeOf(change(all, "One", { type: "setDone", done: false }));

    const doneIn = (tree: Tree) => ["Act", "Tale"].map((name) => tallyOf(tree, name)?.isDone);
    expect([one, both, all, unticked].map(doneIn)).toEqual([
      [false, false],
      [true, false],
      [true, true],
      [false, false],
    ]);
  });

  it("UC-37, UC-38 exports a Story with headings, or as its Leaves' text only", () => {
    const story = storyOf(TALE);

    expect(storyFileWithHeadings(story)).toBe(TALE);
    expect(storyFileTextOnly(story)).toBe("Alpha beta gamma\n\nThe end\n");
    expect(fileNameOf(story)).toBe("Tale.md");
  });

  it("UC-40 imports a file with no headings as one Leaf, named after the file", () => {
    const { root } = storyOf("Just some words.\nAnd more.\n", "Loose notes.md");

    expect([root.name, root.children.map((leaf) => leaf.text)]).toEqual(["Loose notes", ["Just some words.\nAnd more."]]);
  });

  it("UC-41 names a Template file after the Template", () => {
    const template = treeOf(readTemplateFile(JSON.stringify({ formatVersion: 1, root: nestedFileNode(1, 2) }), nextId));

    expect(fileNameOf(template)).toBe("L1.json");
  });

  it.each([
    ["UC-95", "**strong** *soft* plain **loud** *last*", 5, ["paragraph: <b>strong| |<i>soft| plain |<b>loud| |<i>last"]],
    ["UC-95", "_quiet_ and ***both***", 3, ["paragraph: <i>quiet| and |<b><i>both"]],
    ["UC-96", "- apples\n- pears", 2, ["bullets: apples / pears"]],
    ["UC-96", "1. first\n2. second\n**done**", 3, ["numbers: first / second", "paragraph: <b>done"]],
    ["a scene break", "* * *", 3, ["paragraph: * * *"]],
    ["an escaped star", "\\*plain\\*", 1, ["paragraph: *plain*"]],
    ["a lone star", "2 * 3 * 4", 5, ["paragraph: 2 * 3 * 4"]],
  ])("%s shows %j as written, counting %i words", (_, text, wordCount, shown) => {
    expect(shownAs(text)).toEqual(shown);
    expect(countWords(text)).toBe(wordCount);
    expect(shownAs(textOf(blocksOf(text)))).toEqual(shown);
  });
});
