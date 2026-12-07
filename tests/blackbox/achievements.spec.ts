import { type Browser, expect, type Page, test } from "@playwright/test";
import {
  achievement,
  category,
  expectEarned,
  expectNotEarned,
  likeButton,
  notice,
  openAchievements,
  PERSON_DELAY,
  penWriter,
  secondsOf,
  shortWords,
  storyBadges,
  totalOf,
  typeAtPace,
  typedWords,
} from "./achievement-actions";
import { signUpAndVerify } from "./account-actions";
import { importFile, writeText } from "./file-actions";
import { openAsAnyone, openShareDialog, publishStory, shareTemplate, useOwnReadAddress } from "./sharing-actions";
import { addLeaf, countOf, deleteTree, makeStory, startStoryFromTemplate, textOf } from "./story-actions";
import { addBranch, createByDrag, makeTemplate, openTree, waitForSaved } from "./template-actions";

const tiers = /Common|Uncommon|Rare|Legendary/;

/** The open achievements by category, in the page's order, with tiers. */
const openAchievementsByCategory: [string, [string, string][]][] = [
  [
    "Writing time",
    [
      ["Moment", "Common"],
      ["Sitting", "Common"],
      ["Hour well spent", "Uncommon"],
      ["Working day", "Uncommon"],
      ["Season", "Rare"],
      ["Vocation", "Legendary"],
      ["Settled in", "Uncommon"],
      ["Devoted", "Rare"],
    ],
  ],
  [
    "Reading time",
    [
      ["Glance", "Common"],
      ["Chapter", "Common"],
      ["Evening in", "Uncommon"],
      ["Bookworm", "Rare"],
      ["Librarian", "Legendary"],
    ],
  ],
  [
    "Words",
    [
      ["First word", "Common"],
      ["First line", "Common"],
      ["Paragraph", "Common"],
      ["Scene", "Uncommon"],
      ["Short story", "Uncommon"],
      ["Novelist", "Rare"],
      ["Author", "Legendary"],
      ["Under way", "Uncommon"],
      ["Long haul", "Rare"],
    ],
  ],
  [
    "Stories",
    [
      ["Once upon a time", "Common"],
      ["Full desk", "Uncommon"],
      ["Prolific", "Rare"],
      ["Out in the world", "Common"],
      ["Small press", "Uncommon"],
      ["Back catalogue", "Rare"],
    ],
  ],
  [
    "Templates",
    [
      ["Blueprint", "Common"],
      ["Toolbox", "Uncommon"],
      ["By the book", "Common"],
      ["Creature of habit", "Uncommon"],
      ["Pass it on", "Common"],
    ],
  ],
  [
    "Social",
    [
      ["Kind word", "Common"],
      ["Generous", "Uncommon"],
      ["Patron", "Rare"],
      ["First reader", "Common"],
      ["Following", "Rare"],
      ["Beloved", "Legendary"],
      ["Borrowed", "Uncommon"],
      ["Standard issue", "Rare"],
    ],
  ],
];

/** Today as the page writes a date, e.g. "December 7, 2026". */
function today(): string {
  return new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

/** Makes a Story with one leaf and opens it. */
async function storyWithLeaf(page: Page, name: string, leaf = "Scene"): Promise<void> {
  await makeStory(page, name);
  await addLeaf(page, name, leaf);
}

/** Types 100 distinct words into the Story's leaf: its Seedling. */
async function growSeedling(page: Page, name: string): Promise<void> {
  await storyWithLeaf(page, name);
  const box = textOf(page, "Scene");
  await box.click();
  await box.pressSequentially(shortWords(100), { delay: PERSON_DELAY * 2 });
  await page.waitForTimeout(1500);
  await waitForSaved(page);
}

/** Opens a Story's root from the Stories list. */
async function openStory(page: Page, name: string): Promise<void> {
  // A save's own navigation can abort the first try.
  await page.goto("/stories").catch(async () => page.goto("/stories"));
  await openTree(page, "Stories", name);
}

/** Publishes a short two-word Story; returns its Share link. */
async function publishShortStory(page: Page, name: string): Promise<string> {
  await storyWithLeaf(page, name);
  await writeText(page, "Scene", `${name} words`);
  return publishStory(page);
}

/** Signs up a second Writer in a fresh browser. */
async function secondWriter(browser: Browser, label: string): Promise<Page> {
  const second = await (await browser.newContext()).newPage();
  await signUpAndVerify(second, label);
  await useOwnReadAddress(second);
  return second;
}

/** Returns paragraphs of distinct words, about a screen each. */
function paragraphs(total: number, perParagraph: number): string {
  const all = shortWords(total, "r").split(" ");
  const chunks: string[] = [];
  for (let start = 0; start < all.length; start += perParagraph) chunks.push(all.slice(start, start + perParagraph).join(" "));
  return chunks.join("\n\n");
}

test("UC-72 The Achievements page", async ({ page }) => {
  await signUpAndVerify(page, "uc72");
  await page.goto("/stories");
  await openAchievements(page);
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(headings).toHaveText(openAchievementsByCategory.map(([name]) => name));
  await expect(category(page, "Writing time")).toContainText("Because nothing is more precious than time.");
  for (const [name, list] of openAchievementsByCategory) {
    const total = await totalOf(page, name);
    expect(total, `${name} total`).not.toMatch(/[1-9]/);
    for (const [award, tier] of list) {
      const item = achievement(page, award);
      await expect(item).toHaveCount(1);
      await expect(item.getByRole("paragraph").first()).not.toBeEmpty();
      await expect(item).toContainText(tier);
      await expect(item).not.toContainText("Earned");
    }
  }
  const hidden = achievement(page, "???");
  await expect(hidden.first()).toBeVisible();
  for (const item of await hidden.all()) {
    await expect(item).toContainText("Hidden achievement");
    await expect(item).toContainText("?");
    await expect(item).not.toContainText(tiers);
  }
});

test("UC-73 Earn the first word", async ({ page }) => {
  test.setTimeout(90_000);
  await signUpAndVerify(page, "uc73");
  await storyWithLeaf(page, "Tale");
  const box = textOf(page, "Scene");
  await box.click();
  const link = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Achievements", exact: true });
  // Three long words at a person's pace keep keys coming.
  let isTyping = true;
  const typing = box.pressSequentially("extraordinarily magnificently wonderful", { delay: 250 }).finally(() => {
    isTyping = false;
  });
  await expect(link).toHaveClass(/marked/, { timeout: 9000 });
  expect(isTyping, "the mark showed while the keys kept coming").toBe(true);
  await expect(notice(page, "First word")).toHaveCount(0);
  await typing;
  await page.waitForTimeout(12_000);
  await expect(notice(page, "First word")).toBeVisible();
  await openAchievements(page);
  await expectEarned(page, "First word");
  await expect(achievement(page, "First word")).toContainText(today());
  expect(await typedWords(page)).toBe(3);
});

test("UC-74 A paste and an import earn no words", async ({ page }) => {
  await signUpAndVerify(page, "uc74");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await storyWithLeaf(page, "Pasted");
  const box = textOf(page, "Scene");
  await box.click();
  await page.evaluate(`navigator.clipboard.writeText(${JSON.stringify(shortWords(200, "p"))})`);
  await box.press("Control+V");
  await box.blur();
  await waitForSaved(page);
  await expect(countOf(page, "Scene")).toHaveText(/^200\b/);
  await page.goto("/stories");
  await importFile(page, "Imported.md", "text/markdown", `# Imported\n\n## Part\n\n${shortWords(200, "m")}\n`);
  await openTree(page, "Stories", "Imported");
  await expect(countOf(page, "Imported")).toHaveText(/^200\b/);
  await openAchievements(page);
  expect(await typedWords(page)).toBe(0);
  for (const award of ["First word", "First line", "Paragraph"]) await expectNotEarned(page, award);
});

test("UC-75 Keyboard mash earns no words", async ({ page }) => {
  await signUpAndVerify(page, "uc75");
  await storyWithLeaf(page, "Mash");
  await typeAtPace(page, "Scene", `${"tree ".repeat(10)}aaaaaa sdfgh`);
  await openAchievements(page);
  expect(await typedWords(page)).toBe(1);
});

test("UC-76 Deleted words stay counted", async ({ page }) => {
  await signUpAndVerify(page, "uc76");
  await storyWithLeaf(page, "Redo");
  await typeAtPace(page, "Scene", shortWords(10, "a"));
  const box = textOf(page, "Scene");
  await box.press("Control+A");
  await box.press("Backspace");
  await expect(box).toHaveValue("");
  await typeAtPace(page, "Scene", shortWords(10, "e"));
  await openAchievements(page);
  expect(await typedWords(page)).toBe(20);
  await expectEarned(page, "First line");
});

test("UC-77 Writing time counts steady typing", async ({ page }) => {
  test.setTimeout(150_000);
  await signUpAndVerify(page, "uc77");
  await storyWithLeaf(page, "Steady");
  const box = textOf(page, "Scene");
  await box.click();
  const started = Date.now();
  let index = 0;
  while (Date.now() - started < 70_000) {
    index += 1;
    await box.pressSequentially(`a${index} `, { delay: PERSON_DELAY });
  }
  await page.waitForTimeout(1500);
  await openAchievements(page);
  const seconds = await secondsOf(page, "Writing time");
  expect(seconds, await totalOf(page, "Writing time")).toBeGreaterThanOrEqual(60);
  expect(seconds, await totalOf(page, "Writing time")).toBeLessThanOrEqual(70);
  await expectEarned(page, "Moment");
});

test("UC-78 The clock stops after ten seconds", async ({ page }) => {
  test.setTimeout(180_000);
  await signUpAndVerify(page, "uc78");
  await storyWithLeaf(page, "Gaps");
  const box = textOf(page, "Scene");
  for (let round = 1; round <= 5; round += 1) {
    await box.click();
    await box.press("Control+End");
    await box.pressSequentially(`a${round} `, { delay: PERSON_DELAY });
    await page.waitForTimeout(20_000);
  }
  await openAchievements(page);
  expect(await secondsOf(page, "Writing time"), await totalOf(page, "Writing time")).toBeLessThan(10);
  await expectNotEarned(page, "Moment");
});

/** Types steadily into a text box for the given time. */
async function typeFor(page: Page, label: string, milliseconds: number, prefix: string): Promise<void> {
  const box = page.getByRole("textbox", { name: label, exact: true });
  await box.click();
  await box.press("Control+End");
  const started = Date.now();
  let index = 0;
  while (Date.now() - started < milliseconds) {
    index += 1;
    await box.pressSequentially(` ${prefix}${index}`, { delay: PERSON_DELAY * 2 });
  }
  await page.waitForTimeout(1500);
}

test("UC-79 Names and notes count; Templates do not", async ({ page }) => {
  test.setTimeout(120_000);
  await signUpAndVerify(page, "uc79");
  await storyWithLeaf(page, "Tale");
  // Notes first: renaming renames the note's box too.
  await typeFor(page, "Text of Tale", 12_000, "o");
  await typeFor(page, "Name of Tale", 8000, "n");
  await waitForSaved(page);
  await openAchievements(page);
  const storySeconds = await secondsOf(page, "Writing time");
  const storyWords = await typedWords(page);
  expect(storySeconds).toBeGreaterThan(0);
  expect(storyWords).toBeGreaterThan(0);

  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Act");
  await typeFor(page, "Text of Frame", 20_000, "t");
  await waitForSaved(page);
  await openAchievements(page);
  expect(await secondsOf(page, "Writing time")).toBe(storySeconds);
  expect(await typedWords(page)).toBe(storyWords);
});

test("UC-80 Typing no person could do", async ({ page }) => {
  await signUpAndVerify(page, "uc80");
  await storyWithLeaf(page, "Burst");
  const box = textOf(page, "Scene");
  await box.click();
  const started = Date.now();
  await box.pressSequentially(shortWords(300, "b"), { delay: 0 });
  expect(Date.now() - started, "typed in under 10 seconds").toBeLessThan(10_000);
  await page.waitForTimeout(1500);
  await waitForSaved(page);
  await expect(countOf(page, "Scene")).toHaveText(/^300\b/);
  await openAchievements(page);
  expect(await typedWords(page)).toBeLessThan(40);
});

test("UC-81 A Story's badges", async ({ page }) => {
  test.setTimeout(180_000);
  await signUpAndVerify(page, "uc81");
  await makeStory(page, "Second");
  await growSeedling(page, "First");
  await openStory(page, "First");
  await expect(storyBadges(page)).toHaveText([/Seedling/]);
  await openStory(page, "Second");
  await expect(storyBadges(page)).toHaveCount(0);
  await openAchievements(page);
  await expectEarned(page, "Paragraph");
});

test("UC-82 Deleting a Story keeps achievements", async ({ page }) => {
  test.setTimeout(180_000);
  await signUpAndVerify(page, "uc82");
  await growSeedling(page, "First");
  await openAchievements(page);
  await expectEarned(page, "Paragraph");
  const before = await typedWords(page);
  await page.goto("/stories");
  await deleteTree(page, "First");
  await expect(page.getByRole("list", { name: "Stories", exact: true }).getByRole("link", { name: "First" })).toHaveCount(0);
  await openAchievements(page);
  await expectEarned(page, "Paragraph");
  expect(await typedWords(page)).toBe(before);
});

test("UC-83 Badges on a Share link", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await penWriter(page, "uc83");
  await growSeedling(page, "Grown");
  const link = await publishStory(page);
  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const badges = reader.getByRole("main").getByRole("list", { name: "Badges" }).getByRole("listitem");
  await expect(badges).toHaveCount(2);
  for (const badge of await badges.all()) {
    await expect(badge.locator("svg").first()).toBeVisible();
    await expect(badge).toHaveText("");
  }
  const text = await reader.locator("body").innerText();
  for (const hint of ["Seedling", "In the open", "Common", "Typed words", "First word", "Paragraph", "Once upon a time"]) {
    expect(text).not.toContain(hint);
  }
});

test("UC-84 Story achievements", async ({ page }) => {
  test.setTimeout(90_000);
  await penWriter(page, "uc84");
  await storyWithLeaf(page, "Tale");
  await writeText(page, "Scene", "Some words");
  await openAchievements(page);
  await expectEarned(page, "Once upon a time");
  await expectNotEarned(page, "Out in the world");
  await openStory(page, "Tale");
  await publishStory(page);
  await openAchievements(page);
  await expectEarned(page, "Out in the world");
  await openStory(page, "Tale");
  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: "Unpublish", exact: true }).click();
  await page.keyboard.press("Escape");
  await publishStory(page);
  await openAchievements(page);
  expect(await totalOf(page, "Stories")).toBe("1 started, 1 published");
});

test("UC-85 Template achievements", async ({ page }) => {
  test.setTimeout(90_000);
  await penWriter(page, "uc85");
  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Act");
  await waitForSaved(page);
  await openAchievements(page);
  await expectEarned(page, "Blueprint");
  await expectNotEarned(page, "By the book");
  await startStoryFromTemplate(page, "Frame");
  await openAchievements(page);
  await expectEarned(page, "By the book");
  await expectNotEarned(page, "Pass it on");
  await page.goto("/templates");
  await openTree(page, "Templates", "Frame");
  await shareTemplate(page);
  await openAchievements(page);
  await expectEarned(page, "Pass it on");
});

/** Publishes a Story and has a second Writer like it; returns both. */
async function likedStory(page: Page, browser: Browser, label: string): Promise<{ link: string; second: Page }> {
  await penWriter(page, label);
  const link = await publishShortStory(page, "Tale");
  const second = await secondWriter(browser, `${label}b`);
  await second.goto(link);
  await likeButton(second).click();
  await expect(second.getByRole("button", { name: "Liked", exact: true })).toHaveAttribute("aria-pressed", "true");
  return { link, second };
}

/** Expects the Story's Writer to hold First reader and the Noticed badge. */
async function expectNoticed(page: Page): Promise<void> {
  await openAchievements(page);
  await expectEarned(page, "First reader");
  await openStory(page, "Tale");
  await expect(storyBadges(page).filter({ hasText: "Noticed" })).toHaveCount(1);
}

test("UC-86 Like a published Story", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const { second } = await likedStory(page, browser, "uc86");
  await second.reload();
  await expect(likeButton(second)).toHaveText("Liked");
  await expect(likeButton(second)).toHaveAttribute("aria-pressed", "true");
  await openAchievements(second);
  await expectEarned(second, "Kind word");
  await expectNoticed(page);

  await second.goBack();
  await likeButton(second).click();
  await expect(likeButton(second)).toHaveText("Like");
  await expect(likeButton(second)).not.toHaveAttribute("aria-pressed", "true");
  await second.reload();
  await expect(likeButton(second)).toHaveText("Like");
  await expectNoticed(page);
  await openAchievements(second);
  await expectEarned(second, "Kind word");

  await second.goBack();
  await likeButton(second).click();
  await expect(likeButton(second)).toHaveText("Liked");
});

test("UC-87 Who may like", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await penWriter(page, "uc87");
  const link = await publishShortStory(page, "Tale");
  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  const main = reader.getByRole("main");
  await expect(main.getByRole("link", { name: "Log in to like" })).toBeVisible();
  await expect(main.getByRole("button", { name: /^Liked?$/ })).toHaveCount(0);
  await main.getByRole("link", { name: "Log in to like" }).click();
  await reader.goto(link);
  await expect(main).toContainText("0 likes");

  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tale");
  await expect(likeButton(page)).toHaveCount(0);
});

test("UC-88 Like and copy a shared Template", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await penWriter(page, "uc88");
  await makeTemplate(page, "Atlas");
  await addBranch(page, "Atlas", "North");
  const link = await shareTemplate(page);
  const second = await secondWriter(browser, "uc88b");
  await second.goto(link);
  await likeButton(second).click();
  await second.getByRole("button", { name: "Copy to my Templates", exact: true }).click();
  await expect(likeButton(second)).toHaveText("Liked");
  await expect(likeButton(second)).toHaveAttribute("aria-pressed", "true");
  await second.reload();
  await expect(likeButton(second)).toHaveText("Liked");
  await page.goto("/stories");
  await openAchievements(page);
  await expectEarned(page, "First reader");
  await expectEarned(page, "Borrowed");
});

test("UC-89 Unpublishing ends a Story's likes", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const { link, second } = await likedStory(page, browser, "uc89");
  await openStory(page, "Tale");
  const dialog = await openShareDialog(page);
  await dialog.getByRole("button", { name: "Unpublish", exact: true }).click();
  await page.keyboard.press("Escape");
  const newLink = await publishStory(page);
  expect(newLink).not.toBe(link);
  await second.goto(newLink);
  await expect(likeButton(second)).toHaveText("Like");
  await expect(likeButton(second)).not.toHaveAttribute("aria-pressed", "true");
  await expectNoticed(page);
});

test("UC-90 Reading time", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await penWriter(page, "uc90");
  await storyWithLeaf(page, "Long");
  await writeText(page, "Scene", paragraphs(600, 50));
  await waitForSaved(page);
  await expect(countOf(page, "Scene")).toHaveText(/^600\b/);
  const link = await publishStory(page);
  const second = await secondWriter(browser, "uc90b");
  await second.goto(link);
  await expect(second.getByRole("heading", { level: 1 })).toHaveText("Long");
  const height = await second.evaluate<number>("document.documentElement.scrollHeight - window.innerHeight");
  const steps = 14;
  for (let step = 1; step <= steps; step += 1) {
    await second.waitForTimeout(5000);
    await second.mouse.wheel(0, Math.ceil(height / steps) + 10);
  }
  await second.waitForTimeout(2000);
  await openAchievements(second);
  expect(await secondsOf(second, "Reading time"), await totalOf(second, "Reading time")).toBeGreaterThanOrEqual(60);
  await expectEarned(second, "Glance");
});

/** Keeps a Share link open and in view for 90 seconds. */
async function readFor90Seconds(reader: Page, link: string): Promise<void> {
  await reader.goto(link);
  await expect(reader.getByRole("heading", { level: 1 })).toBeVisible();
  await reader.mouse.wheel(0, 2000);
  await reader.waitForTimeout(90_000);
}

test("UC-91 Reading time is capped", async ({ page, browser }) => {
  test.setTimeout(360_000);
  await penWriter(page, "uc91");
  await storyWithLeaf(page, "Brief");
  await writeText(page, "Scene", shortWords(50, "c"));
  const link = await publishStory(page);
  const second = await secondWriter(browser, "uc91b");
  // The Story's Writer reads alongside the second Writer's first visit.
  await Promise.all([readFor90Seconds(second, link), readFor90Seconds(page, link)]);
  await openAchievements(second);
  const firstVisit = await secondsOf(second, "Reading time");
  expect(firstVisit, await totalOf(second, "Reading time")).toBeGreaterThan(0);
  expect(firstVisit, await totalOf(second, "Reading time")).toBeLessThanOrEqual(30);
  await openAchievements(page);
  expect(await totalOf(page, "Reading time")).toBe("No time yet");

  await readFor90Seconds(second, link);
  await openAchievements(second);
  expect(await secondsOf(second, "Reading time")).toBe(firstVisit);

  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("Brief");
  expect(await reader.locator("body").innerText()).not.toMatch(/reading time/i);
});

test("UC-92 Hidden achievements stay hidden", async ({ page }) => {
  await signUpAndVerify(page, "uc92");
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    bodies.push(response.text().catch(() => ""));
  });
  await page.goto("/achievements");
  await expect(category(page, "Social")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const sent = await Promise.all(bodies);
  expect(sent.length).toBeGreaterThan(0);
  for (const body of sent) {
    expect(body).not.toMatch(/test[\s_-]?secret/i);
    expect(body).not.toContain("Start 3 Stories");
  }
  const hidden = achievement(page, "???");
  await expect(hidden.first()).toBeVisible();
  await expect(category(page, "Stories").getByRole("heading", { name: "???" })).toHaveCount(1);
});

test("UC-93 Earn a hidden achievement", async ({ page, browser }) => {
  test.skip(process.env.BASE_URL !== undefined, "the hidden test achievement exists only on a local host");
  await signUpAndVerify(page, "uc93");
  for (const name of ["One", "Two"]) await makeStory(page, name);
  // The notice shows where the third Story is started.
  await page.goto("/stories");
  await createByDrag(page, "root", "Three", "Stories");
  await expect(notice(page, "Test secret")).toBeVisible();
  await openAchievements(page);
  const stories = category(page, "Stories");
  await expect(stories.getByRole("heading", { name: "???" })).toHaveCount(0);
  const secret = achievement(page, "Test secret");
  await expect(secret).toContainText("Start 3 Stories");
  await expect(secret).toContainText(tiers);
  // A found picture is drawn as its shape and its ink.
  await expect(secret.locator("svg.badge path")).toHaveCount(2);
  await expectEarned(page, "Test secret");

  const second = await secondWriter(browser, "uc93b");
  await openAchievements(second);
  await expect(category(second, "Stories").getByRole("heading", { name: "???" })).toHaveCount(1);
  await expect(second.getByText("Test secret")).toHaveCount(0);
});
