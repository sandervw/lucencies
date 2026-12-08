import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import {
  addLeaf,
  countOf,
  countWords,
  makeStory,
  setStoryLimit,
  startStoryFromTemplate,
  textOf,
  typeInto,
  words,
} from "./story-actions";
import { addBranch, focusedNode, goBack, makeTemplate, openNode, setWeight, waitForSaved } from "./template-actions";

// The danger colour a count takes when its leaf is over.
const OVER_COLOUR = "rgb(255, 122, 112)";

test("UC-24 Set a word limit", async ({ page }) => {
  await signUpAndVerify(page, "uc24");
  await makeTemplate(page, "Essay");
  await addBranch(page, "Essay", "Intro");
  await addBranch(page, "Essay", "Body");
  await setWeight(page, "Intro", 60);
  await setWeight(page, "Body", 40);
  await waitForSaved(page);
  await startStoryFromTemplate(page, "Essay");
  await setStoryLimit(page, 1000);
  await waitForSaved(page);

  await expect(countOf(page, "Intro")).toHaveText(/\/\s*600 words/);
  await expect(countOf(page, "Body")).toHaveText(/\/\s*400 words/);
  await openNode(page, "Intro");
  await expect(countOf(page, "Untitled")).toHaveText(/\/\s*600 words/);
  await goBack(page, "Essay");
  await openNode(page, "Body");
  await expect(countOf(page, "Untitled")).toHaveText(/\/\s*400 words/);
});

test("UC-25 Write in a leaf", async ({ page }) => {
  await signUpAndVerify(page, "uc25");
  await makeStory(page, "Diary");
  await addLeaf(page, "Diary", "Week");
  await openNode(page, "Week");
  await addLeaf(page, "Week", "Entry");
  const written = words(20);
  const firstWords = words(3);
  // The count follows the typing, inside the pause before a save.
  await typeInto(page, "Entry", "word1");
  await expect(countOf(page, "Entry")).toHaveText(/^1\b/, { timeout: 400 });
  await textOf(page, "Entry").pressSequentially(firstWords.slice("word1".length), { delay: 40 });
  await expect(countOf(page, "Entry")).toHaveText(/^3\b/, { timeout: 400 });
  await expect(countOf(page, "Week")).toHaveText(/^3\b/, { timeout: 400 });
  await textOf(page, "Entry").pressSequentially(written.slice(firstWords.length), { delay: 40 });
  await textOf(page, "Entry").blur();
  await waitForSaved(page);
  for (const name of ["Entry", "Week"]) await expect(countOf(page, name)).toHaveText(/^20\b/);
  await goBack(page, "Diary");
  for (const name of ["Week", "Diary"]) await expect(countOf(page, name)).toHaveText(/^20\b/);

  await page.reload();
  await expect(focusedNode(page, "Diary")).toBeVisible({ timeout: 15_000 });
  for (const name of ["Week", "Diary"]) await expect(countOf(page, name)).toHaveText(/^20\b/);
  await openNode(page, "Week");
  await expect(textOf(page, "Entry")).toHaveValue(written);
  await expect(countOf(page, "Entry")).toHaveText(/^20\b/);
});

test("UC-26 Hard stop", async ({ page }) => {
  await signUpAndVerify(page, "uc26");
  await makeStory(page, "Poem");
  await addLeaf(page, "Poem", "Verse");
  await setStoryLimit(page, 10);
  await expect(countOf(page, "Verse")).toHaveText(/\/\s*10 words/);

  const box = textOf(page, "Verse");
  await typeInto(page, "Verse", words(10));
  await expect(box).toHaveValue(words(10));
  await box.pressSequentially(" eleventh more", { delay: 40 });
  await expect(page.getByRole("alert")).toBeVisible();
  const afterRefusal = await box.inputValue();
  expect(countWords(afterRefusal)).toBe(10);
  expect(afterRefusal).not.toContain("eleventh");

  const kept = words(8);
  for (let index = afterRefusal.length; index > kept.length; index -= 1) await box.press("Backspace");
  await expect(box).toHaveValue(kept);
  await box.pressSequentially(" new1 new2 new3", { delay: 40 });
  const final = await box.inputValue();
  expect(countWords(final)).toBe(10);
  expect(final).toContain("new2");
  expect(final).not.toContain("new3");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("UC-27 Shared limit", async ({ page }) => {
  await signUpAndVerify(page, "uc27");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Act");
  await setStoryLimit(page, 10);
  await expect(countOf(page, "Act")).toHaveText(/\/\s*10 words/);
  await openNode(page, "Act");
  await addLeaf(page, "Act", "First");
  await addLeaf(page, "Act", "Second");

  await typeInto(page, "First", words(6));
  await expect(textOf(page, "First")).toHaveValue(words(6));
  await typeInto(page, "Second", words(5, "more"));
  const second = await textOf(page, "Second").inputValue();
  expect(countWords(second)).toBe(4);
  expect(second).not.toContain("more5");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("UC-28 Over the limit", async ({ page }) => {
  await signUpAndVerify(page, "uc28");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Scene");
  await typeInto(page, "Scene", words(20));
  const box = textOf(page, "Scene");
  await expect(box).toHaveValue(words(20));
  await box.blur();
  await waitForSaved(page);

  await setStoryLimit(page, 10);
  await expect(countOf(page, "Scene")).toHaveText(/^20\s*\/\s*10 words$/);
  await expect(countOf(page, "Scene")).toHaveCSS("color", OVER_COLOUR);
  await box.click();
  await box.press("Control+End");
  await box.pressSequentially(" extra", { delay: 40 });
  await expect(page.getByRole("alert")).toBeVisible();
  const afterRefusal = await box.inputValue();
  expect(countWords(afterRefusal)).toBe(20);
  expect(afterRefusal).not.toContain("extra");
  for (let index = afterRefusal.length; index > words(19).length; index -= 1) await box.press("Backspace");
  await expect(box).toHaveValue(words(19));
  await expect(countOf(page, "Scene")).toHaveText(/^19\b/);
});

test("UC-94 Weight a Story's node", async ({ page }) => {
  await signUpAndVerify(page, "uc94");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Part");
  await setStoryLimit(page, 1000);
  await expect(countOf(page, "Part")).toHaveText(/\/\s*1,?000 words/);
  await openNode(page, "Part");
  await addLeaf(page, "Part", "First");
  await addLeaf(page, "Part", "Second");
  await expect(countOf(page, "First")).toHaveText(/\/\s*1,?000 words/);
  await expect(countOf(page, "Second")).toHaveText(/\/\s*1,?000 words/);

  await openNode(page, "First");
  const weight = page.getByRole("textbox", { name: "Word weight of First", exact: true });
  await expect(weight).toHaveValue("100");
  await weight.fill("30");
  await weight.blur();
  await expect(countOf(page, "First")).toHaveText(/\/\s*300 words/);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "First")).toBeVisible({ timeout: 15_000 });
  await expect(weight).toHaveValue("30");
  await expect(countOf(page, "First")).toHaveText(/\/\s*300 words/);
  await goBack(page, "Part");
  await expect(countOf(page, "First")).toHaveText(/\/\s*300 words/);
  await expect(countOf(page, "Second")).toHaveText(/\/\s*1,?000 words/);
});
