// Requests the achievements tests share: beats, pages, links, and marks.

import { exports } from "cloudflare:workers";
import { expect } from "vitest";

import type { AchievementsPage, Award, ShareLinkMarks, WritingBeat } from "../../src/core/achievements/index";
import type { Edit, ShareLink, Tree } from "../../src/core/trees/index";
import { ORIGIN } from "./auth-requests";
import { send, testWriter, type TestWriter } from "./billing-requests";
import { addNode, makeTree, sendEdit } from "./tree-requests";

/** What a credited save answers. */
export type Credited = Readonly<{ earned: number; badges: readonly { id: string; name: string }[] }>;

/** A Story and the id of its one Leaf. */
export type Written = Readonly<{ story: Tree; leafId: string }>;

/** A beat claiming this much time and this many words. */
export const beatOf = (activeMilliseconds: number, typedWords: number): WritingBeat => ({
  activeMilliseconds,
  typedWords,
  offsetMinutes: 0,
});

/** A save as the editor sends it, its beat in a header. */
export function saveWithBeat(writer: TestWriter, treeId: string, sent: Readonly<{ edit: Edit; beat: WritingBeat }>): Promise<Response> {
  const headers = { cookie: writer.cookie, "content-type": "application/json", "x-writing-beat": JSON.stringify(sent.beat) };
  const request = new Request(`${ORIGIN}/api/trees/${treeId}`, { method: "PATCH", headers, body: JSON.stringify(sent.edit) });
  return exports.default.fetch(request);
}

/** Start a Story with one Leaf. */
export async function storyWithLeaf(writer: TestWriter, name: string): Promise<Written> {
  const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name });
  const leafId = await addNode(writer.cookie, story.id, story.root.id, "Leaf");
  return { story, leafId };
}

/** The Writer's Achievements page. */
export async function pageOf(writer: TestWriter): Promise<AchievementsPage> {
  const response = await send("GET", "/api/achievements", writer.cookie);
  expect(response.status).toBe(200);
  return response.json();
}

/** One category's card on the page. */
export const cardOf = (page: AchievementsPage, category: string) => {
  const card = page.categories.find((listed) => listed.category === category);
  if (card === undefined) {
    throw new Error(`The page has no ${category} category`);
  }
  return card;
};

/** The names of every achievement the page shows as earned. */
export const earnedNames = (page: AchievementsPage): string[] =>
  page.categories.flatMap((card) => card.awards.filter((award) => award.earnedAt !== null).map((award) => award.name));

/** The Writer's earned achievements no notice has shown. */
export async function noticesOf(writer: TestWriter): Promise<Award[]> {
  const body = await (await send("GET", "/api/achievements/notices", writer.cookie)).json<{ notices: Award[] }>();
  return body.notices;
}

/** A new Writer with a Pen name. */
export async function penNamed(label: string): Promise<TestWriter> {
  const writer = await testWriter(label);
  expect((await send("PATCH", "/api/me", writer.cookie, { penName: "Quill" })).status).toBe(204);
  return writer;
}

/** Publish a Story or share a Template. */
export async function share(writer: TestWriter, treeId: string, body?: object): Promise<ShareLink> {
  const response = await send("PUT", `/api/share-links/${treeId}`, writer.cookie, body);
  expect(response.status).toBe(200);
  return response.json();
}

/** A Story and its Share link. */
export type Published = Readonly<{ story: Tree; link: ShareLink }>;

/** Start a Story, give its Leaf this text, and publish it. */
export async function publishedStory(writer: TestWriter, name: string, text = "first draft words"): Promise<Published> {
  const { story, leafId } = await storyWithLeaf(writer, name);
  await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text });
  return { story, link: await share(writer, story.id, { showHeadings: true }) };
}

/** Ask a Share link's marks route; answers the marks. */
export async function marksOf(method: string, token: string, cookie: string, suffix = "marks"): Promise<ShareLinkMarks> {
  const response = await send(method, `/api/read/${token}/${suffix}`, cookie);
  expect(response.status).toBe(200);
  return response.json();
}
