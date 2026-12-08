import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  expectEarned,
  fieldOf,
  fillField,
  drag,
  focusedNode,
  importAndOpen,
  listed,
  openAchievements,
  openAsAnyone,
  openTree,
  secondWriter,
  signUpAndVerify,
  templateFile,
  waitForSaved,
} from "./actions";

const VOYAGE = "# Voyage\n\n## Harbor\n\nHarbor secret note\n\n### Dawn\n\nDawn leaf words\n\n## Dusk\n\nDusk leaf words\n";
const ATLAS = templateFile("Atlas", [
  { name: "North", text: "North note", wordWeight: 40 },
  { name: "South", text: "South note", wordWeight: 60 },
]);

const penName = "Quill Penhand";

// Saves a Pen name on the Account page.
async function setPenName(page: Page): Promise<void> {
  await page.goto("/account");
  await page.getByRole("textbox", { name: "Pen name", exact: true }).fill(penName);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
}

// Returns the editor sidebar's Publish or Share button.
function shareButton(page: Page): Locator {
  return page.getByRole("complementary").getByRole("button", { name: /^(Publish|Share)/ });
}

// Opens the Publish or Share dialog from the editor's sidebar.
async function openShareDialog(page: Page): Promise<Locator> {
  await waitForSaved(page);
  await shareButton(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

// Publishes or shares the open Tree; returns its Share link.
async function shareOpenTree(page: Page, action: "Publish" | "Share"): Promise<string> {
  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: action, exact: true }).click();
  const link = await dialog.getByRole("textbox", { name: "Share link", exact: true }).inputValue();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  return link;
}

// Expects a Share link's page to say it is no longer shared.
async function expectNoLongerShared(reader: Page, link: string): Promise<void> {
  await reader.goto(link);
  await expect(reader.getByRole("heading", { name: "This link is no longer shared" })).toBeVisible();
}

/** Returns the Like button on a Share link's page, liked or not. */
function likeButton(page: Page): Locator {
  return page.getByRole("main").getByRole("button", { name: /^Liked?$/ });
}

test("Sharing: Pen name, publish, republish, share a Template, like, copy, links", async ({ page, browser, request }) => {
  const address = await signUpAndVerify(page, "sharing");
  const reader = await openAsAnyone(browser);
  const second = await secondWriter(browser, "liker");
  const shareLinks = page.getByRole("list", { name: "Share links" }).getByRole("listitem");
  await importAndOpen(page, "Stories", { name: "Voyage.md", text: VOYAGE });
  let storyLink = "";
  let templateLink = "";

  await test.step("UC-59 Publishing needs a Pen name", async () => {
    const dialog = await openShareDialog(page);
    await expect(dialog).toContainText(/Pen name/);
    await dialog.getByRole("link", { name: /Account/ }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(shareLinks).toHaveCount(0);
  });

  await test.step("UC-58 Set a Pen name", async () => {
    const field = page.getByRole("textbox", { name: "Pen name", exact: true });
    await field.fill("x".repeat(41));
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert")).not.toBeEmpty();
    await setPenName(page);
    await page.reload();
    await expect(field).toHaveValue(penName);
  });

  await test.step("UC-60 Publish a Story", async () => {
    await openTree(page, "Stories", "Voyage");
    await fillField(page.getByRole("textbox", { name: "Word limit", exact: true }), "500");
    await page.getByRole("checkbox", { name: "Done: Dusk" }).check();
    const dialog = await openShareDialog(page);
    for (const text of [penName, "You keep all rights to your work.", "0 of 3 Share links used."]) await expect(dialog).toContainText(text);
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
    storyLink = await dialog.getByRole("textbox", { name: "Share link", exact: true }).inputValue();
    await expect(dialog.getByRole("button", { name: "Copy link", exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(shareButton(page)).toHaveText("Published");

    await reader.goto(storyLink);
    const story = reader.getByRole("main");
    await expect(story.getByRole("heading", { level: 1 })).toHaveText("Voyage");
    await expect(story).toContainText(`by ${penName}`);
    for (const name of ["Harbor", "Dawn", "Dusk"]) await expect(story.getByRole("heading", { name, exact: true })).toBeVisible();
    for (const text of ["Dawn leaf words", "Dusk leaf words"]) await expect(story).toContainText(text);
    const pageText = await reader.locator("body").innerText();
    for (const hidden of ["Harbor secret note", "500", address, "In the open"]) expect(pageText).not.toContain(hidden);
    expect(pageText).not.toMatch(/\d+\s*(\/\s*\d+\s*)?words?\b/i);
    await expect(reader.getByRole("checkbox")).toHaveCount(0);
  });

  await test.step("UC-81, UC-83, UC-87 Badges, and who may like", async () => {
    await expect(page.getByRole("list", { name: "This Story's badges", exact: true }).getByRole("listitem")).toHaveText(["In the open"]);
    const badge = reader.getByRole("main").getByRole("list", { name: "Badges" }).getByRole("listitem");
    await expect(badge).toHaveText([""]);
    await expect(badge.locator("svg").first()).toBeVisible();
    await expect(reader.getByRole("main").getByRole("link", { name: "Log in to like" })).toBeVisible();
    await expect(likeButton(reader)).toHaveCount(0);
  });

  await test.step("UC-61, UC-62 Republish a changed Story, without headings", async () => {
    await fillField(fieldOf(page, "Text", "Dusk"), "Brand new words");
    await expect(shareButton(page)).toHaveText("Published, changed");
    await reader.reload();
    await expect(reader.getByRole("main")).toContainText("Dusk leaf words");
    const dialog = await openShareDialog(page);
    await expect(dialog).toContainText("Changed since published.");
    await dialog.getByRole("checkbox", { name: "Show names as headings" }).uncheck();
    await dialog.getByRole("button", { name: "Republish", exact: true }).click();
    await expect(dialog).not.toContainText("Changed since published.");
    await reader.reload();
    await expect(reader.getByRole("main")).toContainText("Brand new words");
    await expect(reader.getByRole("main")).not.toContainText("Dusk leaf words");
    await expect(reader.getByRole("heading", { name: "Dusk", exact: true })).toHaveCount(0);
    await reader.getByRole("button", { name: "Contents", exact: true }).click();
    await expect(reader.getByRole("navigation", { name: "Shared page" }).getByRole("listitem")).toHaveText(["Part 1", "Part 2"]);
  });

  await test.step("UC-86, UC-90 Like a published Story, and read it", async () => {
    const readingBeat = second.waitForRequest((sent) => sent.url().endsWith("/reading"));
    await second.goto(storyLink);
    await readingBeat;
    await likeButton(second).click();
    await expect(likeButton(second)).toHaveAttribute("aria-pressed", "true");
    await second.reload();
    await expect(likeButton(second)).toHaveText("Liked");
    await page.goto(storyLink);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Voyage");
    await expect(likeButton(page)).toHaveCount(0);
  });

  await test.step("UC-65 Share a Template", async () => {
    await importAndOpen(page, "Templates", ATLAS);
    templateLink = await shareOpenTree(page, "Share");
    await reader.goto(templateLink);
    const shared = reader.getByRole("main");
    await expect(shared.getByRole("heading", { level: 1 })).toHaveText("Atlas");
    for (const text of [`A Template by ${penName}`, "Atlas root note"]) await expect(shared).toContainText(text);
    const branches = shared.getByRole("list", { name: "Branches of Atlas" }).getByRole("listitem");
    await expect(branches.filter({ hasText: "North" })).toContainText(/North note[\s\S]*40%|40%[\s\S]*North note/);
    await expect(branches.filter({ hasText: "South" })).toContainText(/South note[\s\S]*60%|60%[\s\S]*South note/);
    await expect(shared.getByRole("link", { name: "Sign up to copy" })).toBeVisible();
    await fillField(fieldOf(page, "Text", "North"), "North changed note");
    await waitForSaved(page);
    await reader.reload();
    await expect(shared).toContainText("North changed note");
  });

  await test.step("UC-66, UC-88 Like and copy a shared Template", async () => {
    await second.goto(templateLink);
    await likeButton(second).click();
    await second.getByRole("button", { name: "Copy to my Templates", exact: true }).click();
    await expect(likeButton(second)).toHaveText("Liked");
    await second.goto("/templates");
    await expect(listed(second, "Templates")).toHaveText(["Atlas"]);
  });

  await test.step("UC-69 Share links on the Account page", async () => {
    await page.goto("/account");
    await expect(page.getByText("2 of 3 Share links used.")).toBeVisible();
    const date = /[A-Z][a-z]+ \d{1,2}, \d{4}/;
    const story = shareLinks.filter({ hasText: "Voyage" });
    const template = shareLinks.filter({ hasText: "Atlas" });
    await expect(story.getByRole("link", { name: "Voyage" })).toHaveAttribute("href", new URL(storyLink).pathname);
    await expect(template.getByRole("link", { name: "Atlas" })).toHaveAttribute("href", new URL(templateLink).pathname);
    for (const [item, kind] of [[story, /Story/], [template, /Template/]] as const) {
      await expect(item).toContainText(kind);
      await expect(item).toContainText(date);
    }
  });

  await test.step("UC-84, UC-85, UC-86, UC-88 Sharing achievements", async () => {
    await openAchievements(page);
    await expectEarned(page, ["Out in the world", "Pass it on", "First reader", "Borrowed"]);
    await openAchievements(second);
    await expectEarned(second, ["Kind word"]);
  });

  await test.step("UC-71 Shared pages stay out of search", async () => {
    const crawler = { headers: { "cf-connecting-ip": `10.71.${Math.floor(Math.random() * 250)}.1` } };
    const shared = await request.get(new URL(storyLink).pathname, crawler);
    expect(await shared.text()).toContain('<meta name="robots" content="noindex">');
    expect(shared.headers()["cache-control"]).toContain("no-store");
    expect(await (await request.get("/sitemap.xml", crawler)).text()).not.toContain("/read/");
    const never = await request.get("/read/neverMadeLink0000000", crawler);
    expect(never.status()).toBe(404);
    expect(await never.text()).toContain('<meta name="robots" content="noindex">');
  });

  await test.step("UC-63, UC-67 Unpublish a Story, and stop sharing a Template", async () => {
    await page.goto("/account");
    await shareLinks.filter({ hasText: "Voyage" }).getByRole("button", { name: "Unpublish", exact: true }).click();
    await expect(shareLinks).toHaveCount(1);
    await expectNoLongerShared(reader, storyLink);
    await expect(reader.getByText(/Voyage|Brand new words/)).toHaveCount(0);
    await openTree(page, "Templates", "Atlas");
    const dialog = await openShareDialog(page);
    await dialog.getByRole("button", { name: "Stop sharing", exact: true }).click();
    await expect(shareButton(page)).toHaveText("Share");
    await expectNoLongerShared(reader, templateLink);
    await second.goto("/templates");
    await expect(listed(second, "Templates")).toHaveText(["Atlas"]);
  });

  await test.step("UC-63, UC-70 Publish again; an archived Story keeps its link", async () => {
    await openTree(page, "Stories", "Voyage");
    const newLink = await shareOpenTree(page, "Publish");
    expect(newLink).not.toBe(storyLink);
    const rootHandle = focusedNode(page, "Voyage").getByRole("button", { name: "Drag Voyage", exact: true });
    await drag(page, rootHandle, page.getByRole("button", { name: "Archive", exact: true }));
    await expect(page).toHaveURL(/\/stories$/);
    await reader.goto(newLink);
    await expect(reader.getByRole("heading", { level: 1 })).toHaveText("Voyage");
  });
});

/** Returns the start of each paragraph on the screen. */
async function shownParagraphs(reader: Page): Promise<string[]> {
  const screenHeight = await reader.evaluate<number>("window.innerHeight");
  return reader.getByRole("paragraph").evaluateAll(
    (elements, height) =>
      elements
        .filter((element) => element.getBoundingClientRect().bottom > 0 && element.getBoundingClientRect().top < height)
        .map((element) => (element.textContent ?? "").slice(0, 4)),
    screenHeight,
  );
}

test("Reading: a long Story keeps its place", async ({ page, browser }) => {
  await signUpAndVerify(page, "reading");
  await setPenName(page);
  const books = ["Book 1", "Book 2", "Book 3", "Book 4", "Book 5", "Book 6"];
  const paragraph = (book: number, index: number) => Array.from({ length: 60 }, (_unused, word) => `b${book}p${index}w${word}`).join(" ");
  const chapter = (book: number) => Array.from({ length: 12 }, (_unused, index) => paragraph(book, index)).join("\n\n");
  const epic = books.map((book, index) => `## ${book}\n\n### Chapter ${index + 1}\n\n${chapter(index + 1)}`).join("\n\n");
  await importAndOpen(page, "Stories", { name: "Epic.md", text: `# Epic\n\n${epic}\n` });
  const reader = await openAsAnyone(browser);
  await reader.goto(await shareOpenTree(page, "Publish"));
  const topBar = reader.getByRole("navigation", { name: "Shared page" });
  const percentage = topBar.getByText(/^\d+%$/);
  const readPercent = async () => Number.parseInt(await percentage.innerText(), 10);

  await test.step("UC-64 Read a long Story", async () => {
    expect(await readPercent()).toBeLessThan(5);
    // Scroll as a reader does, until the fourth branch fills the screen.
    await expect(async () => {
      await reader.mouse.wheel(0, 1200);
      expect((await shownParagraphs(reader)).every((start) => start.startsWith("b4p"))).toBe(true);
    }).toPass({ intervals: [50] });
    await expect(topBar).toBeInViewport();
    await expect.poll(readPercent).toBeGreaterThan(40);

    await reader.reload();
    await expect.poll(() => shownParagraphs(reader)).toContainEqual(expect.stringMatching(/^b4p/));
    expect(await shownParagraphs(reader)).not.toContainEqual(expect.stringMatching(/^b[1-3]p/));

    await topBar.getByRole("button", { name: "Contents", exact: true }).click();
    await expect(topBar.getByRole("listitem")).toHaveText(books);
    await expect(topBar.getByRole("link", { name: "Book 4", exact: true })).toHaveAttribute("aria-current", /.+/);
    await topBar.getByRole("link", { name: "Book 6", exact: true }).click();
    await topBar.getByRole("button", { name: "Contents", exact: true }).click();
    await expect(async () => {
      const bar = await topBar.boundingBox();
      const heading = await reader.getByRole("heading", { name: "Book 6", exact: true }).boundingBox();
      const gap = (heading?.y ?? Number.NaN) - (bar?.y ?? Number.NaN) - (bar?.height ?? 0);
      expect(gap).toBeGreaterThanOrEqual(-2);
      expect(gap).toBeLessThan(80);
    }).toPass();
    await reader.mouse.wheel(0, 100_000);
    await expect(percentage).toHaveText("100%");
  });
});
