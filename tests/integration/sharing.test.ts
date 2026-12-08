import { env as environment, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { SHARE_LINK_CAP_REFUSAL, STORAGE_CEILING_BYTES } from "../../src/core/accounts/index";
import type { ShareLink, Headings, Tree } from "../../src/core/trees/index";
import { ORIGIN, freshIp } from "./auth-requests";
import { freshId, makePaid, send, testWriter, type TestWriter } from "./billing-requests";
import { addNode, makeTree, sendEdit } from "./tree-requests";

type Written = Readonly<{ story: Tree; leafId: string; branchId: string }>;

const HEADINGS_ON: Headings = { showHeadings: true };

const share = (writer: TestWriter, treeId: string, headings: Headings = HEADINGS_ON) =>
  send("PUT", `/api/share-links/${treeId}`, writer.cookie, headings);

const choosePenName = (writer: TestWriter) => send("PATCH", "/api/me", writer.cookie, { penName: " Quill " });

// Each read comes from a new address, under the read limit.
const read = (path: string) =>
  exports.default.fetch(new Request(`${ORIGIN}${path}`, { headers: { "cf-connecting-ip": freshIp() } }));

async function sharer(label: string): Promise<TestWriter> {
  const writer = await testWriter(label);
  expect((await choosePenName(writer)).status).toBe(204);
  return writer;
}

// A Story with one Part: a noted Branch over one Leaf.
async function writtenStory(writer: TestWriter): Promise<Written> {
  const story = await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Lantern" });
  const branchId = await addNode(writer.cookie, story.id, story.root.id, "Hiddenbranch");
  const leafId = await addNode(writer.cookie, story.id, branchId, "Hiddenleaf");
  await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: branchId, text: "secret note" });
  await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text: "first draft words" });
  await sendEdit(writer.cookie, story.id, { type: "setDone", nodeId: leafId, done: true });
  return { story, leafId, branchId };
}

async function published(writer: TestWriter, treeId: string, headings: Headings = HEADINGS_ON): Promise<ShareLink> {
  const response = await share(writer, treeId, headings);
  expect(response.status).toBe(200);
  return response.json();
}

const APP_SHELL = "<html><head><title></title></head><body><div id=\"root\"></div></body></html>";

// Tests run without built assets; this stands in for the app's HTML.
function stubAssets(): void {
  Object.assign(environment, { ASSETS: { fetch: async () => new Response(APP_SHELL, { headers: { "content-type": "text/html" } }) } });
}

const template = (writer: TestWriter, name: string) =>
  makeTree(writer.cookie, { from: "blank", kind: "template", name });

describe("Share links", () => {
  it("refuses to publish before a Pen name is chosen (UC-59)", async () => {
    const writer = await testWriter("no-pen-name");
    const { story } = await writtenStory(writer);

    const response = await share(writer, story.id);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "pen_name_needed" } });
  });

  it("keeps another Writer from publishing, changing, ending, or listing a link", async () => {
    const owner = await sharer("link-owner");
    const stranger = await sharer("link-stranger");
    const { story } = await writtenStory(owner);
    await published(owner, story.id);

    expect((await share(stranger, story.id)).status).toBe(404);
    expect((await send("PATCH", `/api/share-links/${story.id}`, stranger.cookie, { showHeadings: false })).status).toBe(404);
    expect((await send("DELETE", `/api/share-links/${story.id}`, stranger.cookie)).status).toBe(404);
    expect(await (await send("GET", "/api/share-links", stranger.cookie)).json()).toEqual({ shareLinks: [] });
    const listed = await (await send("GET", "/api/share-links", owner.cookie)).json();
    expect(listed).toMatchObject({ shareLinks: [{ treeId: story.id, showHeadings: true }] });
  });

  it("shows the Story as published until it is republished under the same token", async () => {
    const writer = await sharer("republish");
    const { story, leafId } = await writtenStory(writer);
    const link = await published(writer, story.id);

    await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text: "second draft words" });
    const before = await (await read(`/api/read/${link.token}/parts/0`)).json();
    const again = await published(writer, story.id);
    const after = await (await read(`/api/read/${link.token}/parts/0`)).json();

    expect(JSON.stringify(before)).toContain("first draft words");
    expect(again.token).toBe(link.token);
    expect(JSON.stringify(after)).toContain("second draft words");
  });

  it("leaves Node names, notes, limits, Done, IDs, and email out of read answers", async () => {
    const writer = await sharer("hidden");
    const { story, leafId, branchId } = await writtenStory(writer);
    await sendEdit(writer.cookie, story.id, { type: "setWordLimit", wordLimit: 500 });
    const link = await published(writer, story.id, { showHeadings: false });

    const pageResponse = await read(`/api/read/${link.token}`);
    const answers = [await pageResponse.text(), await (await read(`/api/read/${link.token}/parts/0`)).text()];

    expect(JSON.parse(answers[0] ?? "")).toMatchObject({ kind: "story", penName: "Quill", name: "Lantern" });
    expect(pageResponse.headers.get("Cache-Control")).toBe("no-store");
    for (const hidden of ["Hiddenbranch", "Hiddenleaf", "secret note", "wordLimit", "done", writer.email, writer.id]) {
      expect(answers.join(" ")).not.toContain(hidden);
    }
    for (const hidden of [story.id, story.root.id, leafId, branchId]) {
      expect(answers.join(" ")).not.toContain(hidden);
    }
  });

  it("answers 404 for a made-up or ended token, on the API and the page (UC-63)", async () => {
    stubAssets();
    const writer = await sharer("ended");
    const { story } = await writtenStory(writer);
    const link = await published(writer, story.id);
    const live = await read(`/read/${link.token}`);
    expect(live.status).toBe(200);
    expect(await live.text()).toMatch(/Shared page.*noindex/s);
    await send("DELETE", `/api/share-links/${story.id}`, writer.cookie);

    for (const token of [link.token, "made-up-token"]) {
      const api = await read(`/api/read/${token}`);
      const page = await read(`/read/${token}`);
      expect([api.status, page.status]).toEqual([404, 404]);
      expect([api.headers.get("Cache-Control"), page.headers.get("Cache-Control")]).toEqual(["no-store", "no-store"]);
      expect(await page.text()).toContain("This link is no longer shared");
    }
  });

  it("refuses the free Plan's fourth link but not a republish or a paid Writer's (UC-68)", async () => {
    const free = await sharer("cap-free");
    const paid = await sharer("cap-paid");
    await makePaid(paid, freshId("sub"));
    const freeTemplates = [];
    const paidTemplates = [];
    for (const index of [1, 2, 3, 4]) {
      freeTemplates.push(await template(free, `Free ${index}`));
      paidTemplates.push(await template(paid, `Paid ${index}`));
    }

    const freeAnswers = [];
    for (const tree of freeTemplates) freeAnswers.push(await share(free, tree.id));
    for (const tree of paidTemplates) expect((await share(paid, tree.id)).status).toBe(200);

    expect(freeAnswers.map((response) => response.status)).toEqual([200, 200, 200, 409]);
    expect(await freeAnswers[3]?.json()).toEqual({ error: { code: "share_link_cap", message: SHARE_LINK_CAP_REFUSAL } });
    expect((await share(free, freeTemplates[0]?.id ?? "")).status).toBe(200);
  });

  it("counts a published Story's bytes toward the Storage ceiling", async () => {
    const writer = await sharer("published-bytes");
    const { story, leafId } = await writtenStory(writer);
    await published(writer, story.id);
    const filler = await template(writer, "Filler");
    const stored = await environment.DATABASE.prepare(
      `select (select text_bytes from share_links where tree_id = ?1) as link,
        (select text_bytes from trees where id = ?1) as tree`,
    )
      .bind(story.id)
      .first<{ link: number; tree: number }>();
    expect(stored?.link).toBe("first draft words".length);
    const fillerBytes = STORAGE_CEILING_BYTES - (stored?.link ?? 0) - (stored?.tree ?? 0);
    await environment.DATABASE.prepare("update trees set text_bytes = ? where id = ?").bind(fillerBytes, filler.id).run();

    const response = await sendEdit(writer.cookie, story.id, { type: "setText", nodeId: leafId, text: "first draft words!" });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "storage_ceiling" } });
  });

  it("ends the link when the Tree or the account is deleted (UC-70)", async () => {
    const writer = await sharer("deleted");
    const { story } = await writtenStory(writer);
    const kept = await template(writer, "Kept");
    const storyLink = await published(writer, story.id);
    const templateLink = await published(writer, kept.id);

    await send("DELETE", `/api/trees/${story.id}`, writer.cookie);
    const afterTree = await read(`/api/read/${storyLink.token}`);
    await send("DELETE", "/api/me", writer.cookie, { confirmation: "delete my account" });
    const afterAccount = await read(`/api/read/${templateLink.token}`);

    expect([afterTree.status, afterAccount.status]).toEqual([404, 404]);
    const rows = await environment.DATABASE.prepare(
      "select (select count(*) from share_links where token in (?1, ?2)) + (select count(*) from published_nodes where token = ?1) as left",
    )
      .bind(storyLink.token, templateLink.token)
      .first<{ left: number }>();
    expect(rows?.left).toBe(0);
  });

  it("copies a shared Template into the caller's Templates with new IDs (UC-66)", async () => {
    const owner = await sharer("copy-owner");
    const reader = await testWriter("copy-reader");
    const shared = await template(owner, "Heist");
    const beat = await addNode(owner.cookie, shared.id, shared.root.id, "Crew");
    const link = await published(owner, shared.id);
    const { story } = await writtenStory(owner);
    const storyLink = await published(owner, story.id);

    const response = await send("POST", `/api/read/${link.token}/copies`, reader.cookie);
    const copy = (await response.json()) as Tree;

    expect(response.status).toBe(201);
    expect(copy).toMatchObject({ kind: "template", root: { name: "Heist", children: [{ name: "Crew" }] } });
    expect([copy.id, copy.root.id, copy.root.children[0]?.id]).not.toContain(shared.id);
    expect(copy.root.children[0]?.id).not.toBe(beat);
    const listed = await (await send("GET", "/api/trees?kind=template", reader.cookie)).json();
    expect(listed).toMatchObject({ trees: [{ id: copy.id }] });
    const original = await (await send("GET", `/api/trees/${shared.id}`, owner.cookie)).json();
    expect(original).toMatchObject({ id: shared.id, root: { children: [{ id: beat, name: "Crew" }] } });
    expect((await send("POST", `/api/read/${storyLink.token}/copies`, reader.cookie)).status).toBe(404);
  });
});
