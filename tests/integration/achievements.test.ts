import { env as environment, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AchievementsPage, Award, ShareLinkMarks, WritingBeat } from "../../src/core/achievements/index";
import type { Edit, ShareLink, Tree } from "../../src/core/trees/index";
import { ORIGIN } from "./auth-requests";
import { send, testWriter, type TestWriter } from "./billing-requests";
import { addNode, makeTree, sendEdit } from "./tree-requests";

type Credited = Readonly<{ earned: number; badges: readonly { id: string; name: string }[] }>;
type Written = Readonly<{ story: Tree; leafId: string }>;

const SECOND = 1000;

// The Worker's clock, moved by hand so credit can be measured.
function stopClock(): (milliseconds: number) => void {
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  return (milliseconds) => {
    now += milliseconds;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

const beatOf = (activeMilliseconds: number, typedWords: number): WritingBeat => ({ activeMilliseconds, typedWords, offsetMinutes: 0 });

// A save as the editor sends it, its beat in a header.
function saveWithBeat(writer: TestWriter, treeId: string, sent: Readonly<{ edit: Edit; beat: WritingBeat }>): Promise<Response> {
  const headers = { cookie: writer.cookie, "content-type": "application/json", "x-writing-beat": JSON.stringify(sent.beat) };
  const request = new Request(`${ORIGIN}/api/trees/${treeId}`, { method: "PATCH", headers, body: JSON.stringify(sent.edit) });
  return exports.default.fetch(request);
}

async function storyWithLeaf(writer: TestWriter, name: string): Promise<Written> {
  const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name });
  const leafId = await addNode(writer.cookie, story.id, story.root.id, "Leaf");
  return { story, leafId };
}

async function pageOf(writer: TestWriter): Promise<AchievementsPage> {
  const response = await send("GET", "/api/achievements", writer.cookie);
  expect(response.status).toBe(200);
  return response.json();
}

const cardOf = (page: AchievementsPage, category: string) => {
  const card = page.categories.find((listed) => listed.category === category);
  if (card === undefined) {
    throw new Error(`The page has no ${category} category`);
  }
  return card;
};

const earnedNames = (page: AchievementsPage): string[] =>
  page.categories.flatMap((card) => card.awards.filter((award) => award.earnedAt !== null).map((award) => award.name));

async function noticesOf(writer: TestWriter): Promise<Award[]> {
  const body = await (await send("GET", "/api/achievements/notices", writer.cookie)).json<{ notices: Award[] }>();
  return body.notices;
}

async function penNamed(label: string): Promise<TestWriter> {
  const writer = await testWriter(label);
  expect((await send("PATCH", "/api/me", writer.cookie, { penName: "Quill" })).status).toBe(204);
  return writer;
}

async function share(writer: TestWriter, treeId: string, body?: object): Promise<ShareLink> {
  const response = await send("PUT", `/api/share-links/${treeId}`, writer.cookie, body);
  expect(response.status).toBe(200);
  return response.json();
}

async function publishedStory(writer: TestWriter, name: string): Promise<Readonly<{ story: Tree; link: ShareLink }>> {
  const { story, leafId } = await storyWithLeaf(writer, name);
  await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text: "first draft words" });
  return { story, link: await share(writer, story.id, { showHeadings: true }) };
}

async function marksOf(method: string, token: string, cookie: string, suffix = "marks"): Promise<ShareLinkMarks> {
  const response = await send(method, `/api/read/${token}/${suffix}`, cookie);
  expect(response.status).toBe(200);
  return response.json();
}

describe("Achievements", () => {
  it("credits a beat by the Worker's clock and at a person's pace", async () => {
    const tick = stopClock();
    const writer = await testWriter("credit");
    const { story, leafId } = await storyWithLeaf(writer, "Clocked");
    const edit = (text: string): Edit => ({ type: "setText", nodeId: leafId, text });

    const first = await saveWithBeat(writer, story.id, { edit: edit("one two three"), beat: beatOf(3 * SECOND, 3) });
    expect(first.status).toBe(200);
    expect(await first.json<Credited>()).toEqual({ earned: 1, badges: [] });

    // One second later, a browser claims five seconds and 300 words.
    tick(SECOND);
    const second = await saveWithBeat(writer, story.id, { edit: edit("one two three four"), beat: beatOf(5 * SECOND, 300) });
    expect((await second.json<Credited>()).earned).toBe(1);

    const page = await pageOf(writer);
    expect(cardOf(page, "writingTime").total).toBe("4 seconds");
    expect(cardOf(page, "words").total).toBe("15 words typed");
    expect(earnedNames(page)).toEqual(["First word", "First line", "Once upon a time"]);
  });

  it("credits nothing for a save with no beat, or a Template's", async () => {
    const writer = await testWriter("uncredited");
    const { story, leafId } = await storyWithLeaf(writer, "Pasted");
    const pasted = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text: "two hundred pasted words" });
    expect(pasted.status).toBe(204);

    const template = await makeTree(writer.cookie, { from: "blank", kind: "template", name: "Plan" });
    const note: Edit = { type: "setText", nodeId: template.root.id, text: "a typed note" };
    expect((await saveWithBeat(writer, template.id, { edit: note, beat: beatOf(20 * SECOND, 3) })).status).toBe(204);

    const page = await pageOf(writer);
    expect(cardOf(page, "writingTime").total).toBe("No time yet");
    expect(cardOf(page, "words").total).toBe("No words typed yet");
  });

  it("refuses a beat it cannot read, storing nothing", async () => {
    const writer = await testWriter("bad-beat");
    const { story, leafId } = await storyWithLeaf(writer, "Unread");
    const edit: Edit = { type: "setText", nodeId: leafId, text: "words" };
    const response = await saveWithBeat(writer, story.id, { edit, beat: { ...beatOf(SECOND, -1) } });
    expect(response.status).toBe(400);
    const stored = await environment.DATABASE.prepare("select text from nodes where id = ?").bind(leafId).first<{ text: string }>();
    expect(stored?.text).toBe("");
  });

  it("shows each notice until it is marked as seen", async () => {
    const writer = await testWriter("notices");
    await storyWithLeaf(writer, "Noticed");
    const notices = await noticesOf(writer);
    expect(notices.map((notice) => notice.name)).toEqual(["Once upon a time"]);

    const seen = { ids: notices.map((notice) => notice.id) };
    expect((await send("POST", "/api/achievements/notices/seen", writer.cookie, seen)).status).toBe(204);
    expect(await noticesOf(writer)).toEqual([]);
    expect(earnedNames(await pageOf(writer))).toEqual(["Once upon a time"]);
  });

  it("tells a hidden achievement only to the Writer who holds it", async () => {
    const hidden = ["h-1", "words", 0, "Deep secret", "Type 5,000 words at once", "rare", '["typedWords"]', 5000, "M0 0Z", "M1 1Z"];
    await environment.DATABASE.prepare("insert into hidden_achievements values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(...hidden)
      .run();
    const finder = await testWriter("finder");
    const other = await testWriter("other");

    const before = await send("GET", "/api/achievements", finder.cookie);
    const sent = await before.clone().text();
    expect(sent).not.toMatch(/secret|5,000|Start 3|M0 0Z|h-1/);
    const page: AchievementsPage = await before.json();
    expect(cardOf(page, "words").darkSlots).toBe(1);
    expect(cardOf(page, "stories").darkSlots).toBe(1);

    for (const name of ["One", "Two", "Three"]) {
      await makeTree(finder.cookie, { from: "blank", kind: "story", name });
    }
    const found = cardOf(await pageOf(finder), "stories");
    expect(found.darkSlots).toBe(0);
    expect(found.awards.at(-1)).toMatchObject({ name: "Test secret", tier: "rare", picture: { kind: "found" } });
    expect((await noticesOf(finder)).map((notice) => notice.name)).toContain("Test secret");

    expect(cardOf(await pageOf(other), "stories").darkSlots).toBe(1);
    expect(await (await send("GET", "/api/achievements/notices", other.cookie)).text()).not.toMatch(/secret/);
  });

  it("shows a Story's badges to its Owner only", async () => {
    const owner = await testWriter("badge-owner");
    const stranger = await testWriter("badge-stranger");
    const { story, leafId } = await storyWithLeaf(owner, "Badged");
    await environment.DATABASE.prepare("insert into story_stats (tree_id, typed_words) values (?, 99)").bind(story.id).run();
    const edit: Edit = { type: "setText", nodeId: leafId, text: "the hundredth word" };
    const credited = await (await saveWithBeat(owner, story.id, { edit, beat: beatOf(SECOND, 1) })).json<Credited>();
    expect(credited.badges).toEqual([{ id: "seedling", name: "Seedling" }]);

    const path = `/api/achievements/stories/${story.id}`;
    expect(await (await send("GET", path, owner.cookie)).json()).toEqual({ badges: credited.badges });
    expect((await send("GET", path, stranger.cookie)).status).toBe(404);
  });

  it("counts a like once, and ends it with its Share link", async () => {
    const owner = await penNamed("liked");
    const liker = await testWriter("liker");
    const { story, link } = await publishedStory(owner, "Lantern");

    const liked = await marksOf("PUT", link.token, liker.cookie, "like");
    expect(liked).toEqual({ badges: ["in-the-open", "noticed"], likeCount: 1, reader: "writer", isLiked: true });
    expect((await marksOf("DELETE", link.token, liker.cookie, "like")).likeCount).toBe(0);
    expect((await marksOf("PUT", link.token, liker.cookie, "like")).likeCount).toBe(1);
    expect(cardOf(await pageOf(liker), "social").total).toBe("1 like given, none received");
    expect(cardOf(await pageOf(owner), "social").total).toBe("No likes given, 1 received");

    expect((await send("PUT", `/api/read/${link.token}/like`, owner.cookie)).status).toBe(422);
    expect((await send("PUT", `/api/read/${link.token}/like`, "")).status).toBe(401);
    expect(await marksOf("GET", link.token, "")).toMatchObject({ reader: "visitor", isLiked: false, likeCount: 1 });
    expect((await marksOf("GET", link.token, owner.cookie)).reader).toBe("owner");

    expect((await send("DELETE", `/api/share-links/${story.id}`, owner.cookie)).status).toBe(204);
    const again = await share(owner, story.id, { showHeadings: true });
    expect(await marksOf("GET", again.token, liker.cookie)).toMatchObject({ badges: ["in-the-open", "noticed"], likeCount: 0, isLiked: false });
    expect(cardOf(await pageOf(owner), "stories").total).toBe("1 started, 1 published");
    expect(earnedNames(await pageOf(owner))).toContain("First reader");
  });

  it("counts another Writer's copy of a shared Template", async () => {
    const owner = await penNamed("shared");
    const copier = await testWriter("copier");
    const template = await makeTree(owner.cookie, { from: "blank", kind: "template", name: "Atlas" });
    const link = await share(owner, template.id);
    await share(owner, template.id);

    expect((await send("POST", `/api/read/${link.token}/copies`, owner.cookie)).status).toBe(201);
    expect((await send("POST", `/api/read/${link.token}/copies`, copier.cookie)).status).toBe(201);
    expect(await marksOf("PUT", link.token, copier.cookie, "like")).toMatchObject({ badges: [], likeCount: 1, isLiked: true });

    const page = await pageOf(owner);
    expect(cardOf(page, "templates").total).toBe("1 created, none used, 1 shared");
    expect(earnedNames(page)).toEqual(["Blueprint", "Pass it on", "First reader", "Borrowed"]);
    expect(cardOf(await pageOf(copier), "templates").total).toBe("None created yet");
  });

  it("credits Reading time up to the words reached, and none to the Owner", async () => {
    const tick = stopClock();
    const owner = await penNamed("read");
    const reader = await testWriter("reader");
    const { link } = await publishedStory(owner, "Three words");
    const beat = (writer: TestWriter) => send("POST", `/api/read/${link.token}/reading`, writer.cookie, { wordsReached: 50 });

    for (const writer of [reader, owner]) {
      expect((await beat(writer)).status).toBe(204);
    }
    tick(10 * SECOND);
    for (const writer of [reader, owner, reader]) {
      expect((await beat(writer)).status).toBe(204);
    }
    // Three words give 1.8 seconds at the slow pace.
    expect(cardOf(await pageOf(reader), "readingTime").total).toBe("1 second");
    expect(cardOf(await pageOf(owner), "readingTime").total).toBe("No time yet");
    expect((await send("POST", `/api/read/${link.token}/reading`, "", { wordsReached: 3 })).status).toBe(401);
  });

  it("credits two tabs typing at once for one stretch of time", async () => {
    const tick = stopClock();
    const writer = await testWriter("tabs");
    const left = await storyWithLeaf(writer, "Left tab");
    const tabs = [left, await storyWithLeaf(writer, "Right tab")];
    const save = ({ story, leafId }: Written, seconds: number) =>
      saveWithBeat(writer, story.id, { edit: { type: "setText", nodeId: leafId, text: "one two" }, beat: beatOf(seconds * SECOND, 2) });
    expect((await save(left, 3)).status).toBe(200);

    tick(10 * SECOND);
    const answers = await Promise.all(tabs.map((tab) => save(tab, 10)));

    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(cardOf(await pageOf(writer), "writingTime").total).toBe("13 seconds");
  });

  it("deletes a Writer's records and likes with their account", async () => {
    const owner = await penNamed("kept");
    const leaver = await testWriter("leaver");
    const { link } = await publishedStory(owner, "Stays");
    const { story, leafId } = await storyWithLeaf(leaver, "Goes");
    await saveWithBeat(leaver, story.id, { edit: { type: "setText", nodeId: leafId, text: "one" }, beat: beatOf(SECOND, 1) });
    await marksOf("PUT", link.token, leaver.cookie, "like");
    await send("POST", `/api/read/${link.token}/reading`, leaver.cookie, { wordsReached: 3 });
    const recordCount = async () => {
      const tables = ["writer_stats where writer_id", "earned_achievements where writer_id", "likes where writer_id", "reading_progress where reader_id"];
      const counts = tables.map((table) => `(select count(*) from ${table} = ?1)`).join(" + ");
      const row = await environment.DATABASE.prepare(`select ${counts} as total`).bind(leaver.id).first<{ total: number }>();
      return row?.total;
    };
    expect(await recordCount()).toBeGreaterThanOrEqual(4);

    expect((await send("DELETE", "/api/me", leaver.cookie, { confirmation: "delete my account" })).status).toBe(204);

    expect(await recordCount()).toBe(0);
    expect((await marksOf("GET", link.token, "")).likeCount).toBe(0);
    expect(earnedNames(await pageOf(owner))).toContain("First reader");
  });
});
