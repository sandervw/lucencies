import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import {
  addLeaf,
  closeAllDetails,
  countOf,
  countWords,
  deleteNode,
  dropOn,
  makeStory,
  openNode,
  setStoryLimit,
  setWeight,
  startStoryFromTemplate,
  textOf,
  typeInto,
  words,
} from "./story-actions";
import {
  addBranch,
  isPhone,
  makeTemplate,
  namesUnder,
  nodeItem,
  openDetails,
  startDrag,
  waitForSaved,
} from "./template-actions";

test("UC-21 Start from a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc21");
  await makeTemplate(page, "Saga");
  await addBranch(page, "Saga", "Alpha");
  await addBranch(page, "Alpha", "Inner");
  await addBranch(page, "Saga", "Beta");
  await openDetails(page, "Alpha");
  await page.getByRole("textbox", { name: "Text of Alpha" }).fill("Notes on alpha");
  await setWeight(page, "Alpha", 60);
  await setWeight(page, "Beta", 40);
  await waitForSaved(page);

  await startStoryFromTemplate(page, "Saga");
  await waitForSaved(page);
  await page.goto("/stories");
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Saga", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Saga", exact: true })).toBeVisible();
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Inner", "Untitled", "Beta", "Untitled"]);
  expect(await namesUnder(page, "Alpha")).toEqual(["Inner", "Untitled"]);
  expect(await namesUnder(page, "Beta")).toEqual(["Untitled"]);
  await expect(page.getByRole("checkbox", { name: "Done: Untitled" })).toHaveCount(2);
  await openNode(page, "Alpha");
  await expect(textOf(page, "Alpha")).toHaveValue("Notes on alpha");
  await expect(page.getByRole("textbox", { name: "Word weight of Alpha" })).toHaveValue("60");
  await openNode(page, "Beta");
  await expect(page.getByRole("textbox", { name: "Word weight of Beta" })).toHaveValue("40");
  await expect(countOf(page, "Saga")).toHaveText(/^0 words/);
});

test("UC-22 Create an empty Story", async ({ page }) => {
  await signUpAndVerify(page, "uc22");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Part");
  await addLeaf(page, "Part", "Page");
  await waitForSaved(page);

  await page.goto("/stories");
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Book", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Book", exact: true })).toBeVisible();
  expect(await namesUnder(page, "Book")).toEqual(["Part", "Page"]);
  await expect(page.getByRole("checkbox", { name: "Done: Part" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Done: Page" })).toBeVisible();
});

test("UC-23 Add from a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc23");
  await makeTemplate(page, "Kit");
  await addBranch(page, "Kit", "Gear");
  await waitForSaved(page);
  await makeStory(page, "Trip");
  await addLeaf(page, "Trip", "Day");
  await waitForSaved(page);

  if (isPhone(page)) {
    await openNode(page, "Day");
    await page.getByRole("combobox", { name: "Add from Template under Day" }).selectOption({ label: "Kit" });
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Template Kit" }));
    await dropOn(page, page.getByRole("textbox", { name: "Name of Day", exact: true }));
  }
  await expect(nodeItem(page, "Kit")).toBeVisible();
  expect(await namesUnder(page, "Day")).toEqual(["Kit", "Gear", "Untitled"]);
  await waitForSaved(page);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Name of Day", exact: true })).toBeVisible();
  expect(await namesUnder(page, "Day")).toEqual(["Kit", "Gear", "Untitled"]);
});

test("UC-24 Set a word limit", async ({ page }) => {
  await signUpAndVerify(page, "uc24");
  await makeStory(page, "Essay");
  await addLeaf(page, "Essay", "Intro");
  await addLeaf(page, "Intro", "Hook");
  await addLeaf(page, "Essay", "Body");
  await addLeaf(page, "Body", "Point");
  await setWeight(page, "Intro", 60);
  await setWeight(page, "Body", 40);
  await setStoryLimit(page, "Essay", 1000);
  await waitForSaved(page);

  await expect(countOf(page, "Intro")).toHaveText(/\/\s*600 words/);
  await expect(countOf(page, "Body")).toHaveText(/\/\s*400 words/);
  await expect(countOf(page, "Hook")).toHaveText(/\/\s*600 words/);
  await expect(countOf(page, "Point")).toHaveText(/\/\s*400 words/);
});

test("UC-25 Write in a leaf", async ({ page }) => {
  await signUpAndVerify(page, "uc25");
  await makeStory(page, "Diary");
  await addLeaf(page, "Diary", "Week");
  await addLeaf(page, "Week", "Entry");
  const written = words(20);
  await typeInto(page, "Entry", written);
  await textOf(page, "Entry").blur();
  await waitForSaved(page);
  for (const name of ["Entry", "Week", "Diary"]) await expect(countOf(page, name)).toHaveText(/^20\b/);

  await page.reload();
  await openNode(page, "Entry");
  await expect(textOf(page, "Entry")).toHaveValue(written);
  for (const name of ["Entry", "Week", "Diary"]) await expect(countOf(page, name)).toHaveText(/^20\b/);
});

test("UC-26 Hard stop", async ({ page }) => {
  await signUpAndVerify(page, "uc26");
  await makeStory(page, "Poem");
  await addLeaf(page, "Poem", "Verse");
  await setStoryLimit(page, "Poem", 10);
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
  await addLeaf(page, "Act", "First");
  await addLeaf(page, "Act", "Second");
  await setStoryLimit(page, "Book", 10);
  await expect(countOf(page, "Act")).toHaveText(/\/\s*10 words/);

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

  await setStoryLimit(page, "Book", 10);
  await expect(countOf(page, "Scene")).toHaveText(/^20\s*\/\s*10 words.*over/i);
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

test("UC-29 Tick done", async ({ page }) => {
  await signUpAndVerify(page, "uc29");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Act");
  await addLeaf(page, "Act", "First");
  await addLeaf(page, "Act", "Second");
  await addLeaf(page, "Book", "Coda");
  // Done marks under a node: its own plus any of its branches'.
  const doneMarks = (name: string) => nodeItem(page, name).first().getByText("Done", { exact: true });

  await page.getByRole("checkbox", { name: "Done: First" }).check();
  await expect(doneMarks("Act")).toHaveCount(0);
  await expect(doneMarks("Book")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Done: Second" }).check();
  await expect(doneMarks("Act")).toHaveCount(1);
  await expect(doneMarks("Book")).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Done: Coda" }).check();
  await expect(doneMarks("Book")).toHaveCount(2);
  await page.getByRole("checkbox", { name: "Done: First" }).uncheck();
  await expect(doneMarks("Act")).toHaveCount(0);
  await expect(doneMarks("Book")).toHaveCount(0);
});

test("UC-30 Edit a Story's structure", async ({ page }) => {
  await signUpAndVerify(page, "uc30");
  await makeTemplate(page, "Frame");
  await addBranch(page, "Frame", "Alpha");
  await addBranch(page, "Frame", "Beta");
  await addBranch(page, "Frame", "Gamma");
  await waitForSaved(page);
  await startStoryFromTemplate(page, "Frame");

  const alphaName = page.getByRole("textbox", { name: "Name of Alpha", exact: true });
  await alphaName.fill("Opening");
  await alphaName.blur();
  await addLeaf(page, "Beta", "Extra");
  if (isPhone(page)) {
    await openNode(page, "Extra");
    await page.getByRole("button", { name: "Move out: Extra" }).click();
    await page.getByRole("button", { name: "Move up: Extra" }).click();
    await page.getByRole("button", { name: "Move in: Extra" }).click();
  } else {
    const target = page.getByRole("textbox", { name: "Name of Opening", exact: true });
    await closeAllDetails(page);
    await target.scrollIntoViewIfNeeded();
    await startDrag(page, page.getByRole("button", { name: "Drag Extra" }));
    await dropOn(page, target);
  }
  await expect(nodeItem(nodeItem(page, "Opening"), "Extra")).toBeVisible();
  await typeInto(nodeItem(page, "Opening"), "Untitled", words(3));
  await typeInto(nodeItem(page, "Gamma"), "Untitled", words(5));
  await expect(countOf(page, "Frame")).toHaveText(/^8\b/);
  await deleteNode(page, "Gamma");
  await expect(nodeItem(page, "Gamma")).toHaveCount(0);
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
  await waitForSaved(page);

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Name of Opening", exact: true })).toBeVisible();
  await expect(nodeItem(page, "Alpha")).toHaveCount(0);
  expect(await namesUnder(page, "Opening")).toContain("Extra");
  expect(await namesUnder(page, "Beta")).toEqual(["Untitled"]);
  await expect(nodeItem(page, "Gamma")).toHaveCount(0);
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
});

test("UC-31 Leaf to branch and back", async ({ page }) => {
  await signUpAndVerify(page, "uc31");
  await makeStory(page, "Tale");
  await addLeaf(page, "Tale", "Scene");
  const written = words(20);
  await typeInto(page, "Scene", written);
  await textOf(page, "Scene").blur();
  await expect(countOf(page, "Tale")).toHaveText(/^20\b/);

  await addLeaf(page, "Scene", "Child");
  await expect(page.getByRole("checkbox", { name: "Done: Scene" })).toHaveCount(0);
  await openNode(page, "Scene");
  await expect(textOf(page, "Scene")).toHaveValue(written);
  await expect(textOf(page, "Scene")).toHaveAttribute("placeholder", "Notes");
  await expect(countOf(page, "Tale")).toHaveText(/^0\b/);

  await deleteNode(page, "Child");
  await expect(nodeItem(page, "Child")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Done: Scene" })).toBeVisible();
  await expect(countOf(page, "Tale")).toHaveText(/^20\b/);
});

test("UC-32 Delete a Story", async ({ page }) => {
  await signUpAndVerify(page, "uc32");
  await makeStory(page, "Gone");
  await addLeaf(page, "Gone", "Scene");
  await typeInto(page, "Scene", words(3));
  await textOf(page, "Scene").blur();
  await waitForSaved(page);
  await makeStory(page, "Kept");

  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories" });
  const goneRow = stories.getByRole("listitem").filter({ hasText: "Gone" });
  await expect(goneRow).toContainText("3 words");
  await goneRow.getByRole("button", { name: "Delete" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText("Gone");
  await confirmation.getByRole("button", { name: "Delete" }).click();
  await expect(stories.getByRole("link", { name: "Gone" })).toHaveCount(0);
  await expect(stories.getByRole("link", { name: "Kept" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: "Kept", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gone", exact: true })).toHaveCount(0);
  // The Account page's word total waits for the Account page (README).
});
