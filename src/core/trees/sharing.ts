// What a Share link shows: a published Story, or a shared Template.

import * as validation from "zod";

import { refuse, type Applied, type NextId, type Refusal } from "./refusals";
import { treeAround, type Node, type Tree } from "./tree";
import { countWords } from "./words";

/*============================================
  THE SHARE LINK: as its Owner sees it
  ============================================*/

const linkFields = {
  token: validation.string(),
  treeId: validation.string(),
  /** The Tree's name as it is now. */
  name: validation.string(),
  createdAt: validation.number(),
};

const storyLinkSchema = validation.strictObject({
  kind: validation.literal("story"),
  ...linkFields,
  publishedAt: validation.number(),
  showHeadings: validation.boolean(),
  /** When the Story last changed. */
  changedAt: validation.number(),
});

const templateLinkSchema = validation.strictObject({ kind: validation.literal("template"), ...linkFields });

/** A published Story's Share link, or a shared Template's. */
export const shareLinkSchema = validation.discriminatedUnion("kind", [storyLinkSchema, templateLinkSchema]);

/** One of a Writer's Share links. */
export type ShareLink = Readonly<validation.infer<typeof shareLinkSchema>>;

/** A published Story's Share link. */
export type StoryLink = Extract<ShareLink, { kind: "story" }>;

/** A shared Template's Share link. */
export type TemplateLink = Extract<ShareLink, { kind: "template" }>;

/** What a Writer sends to publish a Story or change its headings. */
export const headingsSchema = validation.strictObject({ showHeadings: validation.boolean() });

/** Whether a published Story shows Node names as headings. */
export type Headings = Readonly<validation.infer<typeof headingsSchema>>;

/** The address of a Share link's page. */
export function readPathOf(token: string): string {
  return `/read/${token}`;
}

/** True when a Story changed after it was last published. */
export function hasChangedSincePublished(link: StoryLink): boolean {
  return link.changedAt > link.publishedAt;
}

/*============================================
  THE PUBLISHED STORY: its Nodes in reading order
  ============================================*/

/** One stored row of a published Story; only a Leaf has text. */
export type PublishedNode = Readonly<{
  part: number;
  position: number;
  level: number;
  name: string;
  text: string;
  wordCount: number;
}>;

/** A Story as Publish copies it: its name and every Part. */
export type Published = Readonly<{ ok: true; name: string; nodes: readonly PublishedNode[] }>;

/** The Refusal for a Story with no words in its Leaves. */
export const NOTHING_TO_PUBLISH = "This Story has no words to publish yet.";

type PartNode = Omit<PublishedNode, "part" | "position">;

// A Branch's note is the Writer's own, so it is left out.
function partNodesUnder(node: Node, level: number): PartNode[] {
  const isLeaf = node.children.length === 0;
  const own = { level, name: node.name, text: isLeaf ? node.text : "", wordCount: isLeaf ? node.wordCount : 0 };
  return [own, ...node.children.flatMap((child) => partNodesUnder(child, level + 1))];
}

/** Publish: the Story as it is now, Part by Part. */
export function publishedStoryOf(story: Tree): Published | Refusal {
  if (story.kind !== "story") {
    return refuse("Only a Story can be published.");
  }
  const nodes = story.root.children.flatMap((child, part) =>
    partNodesUnder(child, 2).map((node, position) => ({ part, position, ...node })),
  );
  if (nodes.every((node) => node.wordCount === 0)) {
    return refuse(NOTHING_TO_PUBLISH);
  }
  return { ok: true, name: story.root.name, nodes };
}

/*============================================
  THE SHARED PAGE: what anyone with the link gets
  ============================================*/

const partSummarySchema = validation.strictObject({ name: validation.string(), wordCount: validation.number() });

/** A Part's name and words, for Contents and the percentage read. */
export type PartSummary = Readonly<validation.infer<typeof partSummarySchema>>;

/** A shared Template's Branch; the same fields a Template file keeps. */
export type SharedBranch = Readonly<{ name: string; text: string; wordWeight: number; children: readonly SharedBranch[] }>;

const sharedBranchSchema: validation.ZodType<SharedBranch> = validation.strictObject({
  name: validation.string(),
  text: validation.string(),
  wordWeight: validation.number(),
  get children() {
    return validation.array(sharedBranchSchema);
  },
});

const sharedStorySchema = validation.strictObject({
  kind: validation.literal("story"),
  penName: validation.string(),
  name: validation.string(),
  showHeadings: validation.boolean(),
  parts: validation.array(partSummarySchema),
});

const sharedTemplateSchema = validation.strictObject({
  kind: validation.literal("template"),
  penName: validation.string(),
  name: validation.string(),
  text: validation.string(),
  branches: validation.array(sharedBranchSchema),
});

/** What GET /api/read/:token answers. */
export const sharedPageSchema = validation.discriminatedUnion("kind", [sharedStorySchema, sharedTemplateSchema]);

/** A published Story's summary, or a whole shared Template. */
export type SharedPage = Readonly<validation.infer<typeof sharedPageSchema>>;

/** A published Story's summary on the wire. */
export type SharedStory = Extract<SharedPage, { kind: "story" }>;

/** A shared Template on the wire. */
export type SharedTemplate = Extract<SharedPage, { kind: "template" }>;

/** What GET /api/read/:token/parts/:part answers. */
export const publishedPartSchema = validation.strictObject({
  nodes: validation.array(
    validation.strictObject({ level: validation.number(), name: validation.string(), text: validation.string() }),
  ),
});

/** One Part's Nodes in reading order. */
export type PublishedPart = Readonly<validation.infer<typeof publishedPartSchema>>;

/** A stored published Story, as its Share link holds it. */
export type StoredPublished = Readonly<{ name: string; showHeadings: boolean; parts: readonly PartSummary[] }>;

/** The published Story's page; with headings off, no Part is named. */
export function sharedStoryOf(stored: StoredPublished, penName: string): SharedStory {
  const { name, showHeadings } = stored;
  const parts = stored.parts.map((part) => ({ name: showHeadings ? part.name : "", wordCount: part.wordCount }));
  return { kind: "story", penName, name, showHeadings, parts };
}

/** One Part for the page; with headings off, no Node is named. */
export function publishedPartOf(nodes: readonly PublishedNode[], headings: Headings): PublishedPart {
  return {
    nodes: nodes.map(({ level, name, text }) => ({ level, name: headings.showHeadings ? name : "", text })),
  };
}

/** The shared Template's page: its notes and Word weights. */
export function sharedTemplateOf(template: Tree, penName: string): SharedTemplate {
  const branchOf = (node: Node): SharedBranch => ({
    name: node.name,
    text: node.text,
    wordWeight: node.wordWeight,
    children: node.children.map(branchOf),
  });
  const { name, text, children } = template.root;
  return { kind: "template", penName, name, text, branches: children.map(branchOf) };
}

/** A shared Template copied, with new IDs, for another Writer. */
export function copySharedTemplate(template: Tree, nextId: NextId): Applied | Refusal {
  if (template.kind !== "template") {
    return refuse("Only a Template can be copied.");
  }
  const copyOf = (node: Node): Node => ({
    id: nextId(),
    name: node.name,
    text: node.text,
    wordWeight: node.wordWeight,
    wordCount: countWords(node.text),
    done: false,
    children: node.children.map(copyOf),
  });
  return { ok: true, tree: treeAround(nextId(), "template", copyOf(template.root)) };
}
