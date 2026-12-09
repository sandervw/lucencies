import { env as environment } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { STORAGE_CEILING_BYTES, STORAGE_REFUSAL, allowanceRefusalFor, wordAllowanceFor } from "../../src/core/accounts/index";
import { storyFileWithHeadings, type Tree } from "../../src/core/trees/index";
import { freshId, makePaid, meOf, planOf, resetStripe, testWriter, type TestWriter } from "./billing-requests";
import { deliverEvent, fakeStripe, subscriptionEvent } from "./stripe-stub";
import { addNode, loadTree, makeTree, sendEdit, treeRequest, wordsOf } from "./tree-requests";

beforeEach(resetStripe);

const FREE_ALLOWANCE = wordAllowanceFor("free");
const FREE_REFUSAL = { error: { code: "word_allowance", message: allowanceRefusalFor("free") } };

// A Story whose stored Word count stands in for many words.
async function fillerStory(writer: TestWriter, wordCount: number): Promise<Tree> {
  const filler = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Filler" });
  await environment.DATABASE.prepare("update trees set word_count = ? where id = ?").bind(wordCount, filler.id).run();
  return filler;
}

async function storyCount(writerId: string): Promise<number | undefined> {
  const row = await environment.DATABASE.prepare("select count(*) as stories from trees where owner_id = ? and kind = 'story'")
    .bind(writerId)
    .first<{ stories: number }>();
  return row?.stories;
}

describe("the Word allowance", () => {
  it("lets exactly one of two concurrent saves past the allowance (UC-46)", async () => {
    const writer = await testWriter("concurrent");
    const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Race" });
    const first = await addNode(writer.cookie, story.id, story.root.id, "First");
    const second = await addNode(writer.cookie, story.id, story.root.id, "Second");
    await fillerStory(writer, FREE_ALLOWANCE - 10);

    const responses = await Promise.all(
      [first, second].map((nodeId) => sendEdit(writer.cookie, story.id, { type: "setText", nodeId, text: wordsOf(10) })),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([204, 422]);
    const refused = responses.find((response) => response.status === 422);
    expect(await refused?.json()).toEqual(FREE_REFUSAL);
    expect(await meOf(writer)).toMatchObject({ wordTotal: FREE_ALLOWANCE, wordAllowance: FREE_ALLOWANCE });
  });

  it("refuses an import past the allowance and creates no Story (UC-47)", async () => {
    const writer = await testWriter("import");
    const source = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Source" });
    const leaf = await addNode(writer.cookie, source.id, source.root.id, "Scene");
    await sendEdit(writer.cookie, source.id, { type: "setText", nodeId: leaf, text: wordsOf(100) });
    const file = storyFileWithHeadings(await loadTree(writer.cookie, source.id));
    await fillerStory(writer, FREE_ALLOWANCE - 50);
    const storiesBefore = await storyCount(writer.id);

    const response = await treeRequest(writer.cookie, "POST", "", { from: "file", kind: "story", fileName: "Source.md", text: file });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual(FREE_REFUSAL);
    expect(await storyCount(writer.id)).toBe(storiesBefore);
  });

  it("refuses a noted Branch that would count by losing its child, changing nothing", async () => {
    const writer = await testWriter("branch");
    const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Notes" });
    const branch = await addNode(writer.cookie, story.id, story.root.id, "Part");
    const child = await addNode(writer.cookie, story.id, branch, "Scene");
    expect((await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: branch, text: wordsOf(20) })).status).toBe(204);
    await fillerStory(writer, FREE_ALLOWANCE - 10);
    const before = await loadTree(writer.cookie, story.id);

    const response = await sendEdit(writer.cookie, story.id, { type: "remove", nodeId: child });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual(FREE_REFUSAL);
    expect(await loadTree(writer.cookie, story.id)).toEqual(before);
    expect(await meOf(writer)).toMatchObject({ wordTotal: FREE_ALLOWANCE - 10 });
  });

  it("keeps the allowance when a Branch gets text as its only child goes", async () => {
    const writer = await testWriter("branchrace");
    const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Race" });
    const branch = await addNode(writer.cookie, story.id, story.root.id, "Part");
    const child = await addNode(writer.cookie, story.id, branch, "Scene");
    await fillerStory(writer, FREE_ALLOWANCE);

    const responses = await Promise.all([
      sendEdit(writer.cookie, story.id, { type: "setText", nodeId: branch, text: wordsOf(20) }),
      sendEdit(writer.cookie, story.id, { type: "remove", nodeId: child }),
    ]);

    expect(responses.map((response) => response.status)).toContain(422);
    expect(await meOf(writer)).toMatchObject({ wordTotal: FREE_ALLOWANCE });
  });

  it("lets a Lapsed writer over the allowance edit down, read, and delete", async () => {
    const writer = await testWriter("lapsed");
    const subscriptionId = freshId("sub");
    await makePaid(writer, subscriptionId);
    const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Lapsed" });
    const leaf = await addNode(writer.cookie, story.id, story.root.id, "Scene");
    await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leaf, text: wordsOf(20) });
    const filler = await fillerStory(writer, FREE_ALLOWANCE + 5000);
    const ended = fakeStripe.subscriptions.get(subscriptionId);
    if (ended === undefined) {
      throw new Error(`The stub lost ${subscriptionId}`);
    }
    ended.status = "canceled";
    await deliverEvent(subscriptionEvent(freshId("evt"), "customer.subscription.deleted", ended));
    expect(await planOf(writer.id)).toEqual({ plan: "free", subscription_status: "canceled" });

    const grown = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leaf, text: wordsOf(25) });
    const shrunk = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leaf, text: wordsOf(5) });

    expect(grown.status).toBe(422);
    expect(shrunk.status).toBe(204);
    expect((await loadTree(writer.cookie, story.id)).root.children[0]?.text).toBe(wordsOf(5));
    expect((await treeRequest(writer.cookie, "DELETE", `/${filler.id}`)).status).toBe(204);
    expect(await meOf(writer)).toMatchObject({ plan: "free", billingPeriod: null, wordTotal: 5 });
  });
});

describe("the Storage ceiling", () => {
  it("refuses a Branch's text past the ceiling and stores what fits", async () => {
    const writer = await testWriter("storage");
    const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Notes" });
    const branch = await addNode(writer.cookie, story.id, story.root.id, "Part");
    await addNode(writer.cookie, story.id, branch, "Scene");
    const filler = await makeTree(writer.cookie, { from: "blank", kind: "template", name: "Filler" });
    await environment.DATABASE.prepare("update trees set text_bytes = ? where id = ?")
      .bind(STORAGE_CEILING_BYTES - 10, filler.id)
      .run();

    const over = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: branch, text: "é".repeat(5) + "x" });
    const fitting = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: branch, text: "é".repeat(5) });

    expect(over.status).toBe(422);
    expect(await over.json()).toEqual({ error: { code: "storage_ceiling", message: STORAGE_REFUSAL } });
    expect(fitting.status).toBe(204);
    expect((await loadTree(writer.cookie, story.id)).root.children[0]?.text).toBe("é".repeat(5));
  });
});
