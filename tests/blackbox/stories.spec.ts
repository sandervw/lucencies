import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import {
  addLeaf,
  countOf,
  deleteNode,
  makeStory,
  nodeOnScreen,
  startStoryFromTemplate,
  textOf,
  typeInto,
  words,
} from "./story-actions";
import {
  addBranch,
  finishDrag,
  focusedNode,
  goBack,
  isPhone,
  makeTemplate,
  namesUnder,
  nodeItem,
  openNode,
  setWeight,
  startDrag,
  waitForSaved,
} from "./template-actions";

test("UC-21 Start from a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc21");
  await makeTemplate(page, "Saga");
  await addBranch(page, "Saga", "Alpha");
  await addBranch(page, "Saga", "Beta");
  await page.getByRole("textbox", { name: "Text of Alpha" }).fill("Notes on alpha");
  await setWeight(page, "Beta", 40);
  await openNode(page, "Alpha");
  await setWeight(page, "Alpha", 60);
  await addBranch(page, "Alpha", "Inner");
  await waitForSaved(page);

  await startStoryFromTemplate(page, "Saga");
  await waitForSaved(page);
  await page.goto("/stories");
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Saga", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Saga", exact: true })).toBeVisible();
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Beta"]);
  await expect(countOf(page, "Saga")).toHaveText(/^0 words/);
  await expect(textOf(page, "Alpha")).toHaveValue("Notes on alpha");

  await openNode(page, "Alpha");
  await expect(page.getByRole("textbox", { name: "Word weight of Alpha" })).toHaveValue("60");
  expect(await namesUnder(page, "Alpha")).toEqual(["Inner"]);
  await openNode(page, "Inner");
  expect(await namesUnder(page, "Inner")).toEqual(["Untitled"]);
  await expect(page.getByRole("checkbox", { name: "Done: Untitled" })).toHaveCount(1);
  await goBack(page, "Alpha");
  await goBack(page, "Saga");
  await openNode(page, "Beta");
  await expect(page.getByRole("textbox", { name: "Word weight of Beta" })).toHaveValue("40");
  expect(await namesUnder(page, "Beta")).toEqual(["Untitled"]);
  await expect(page.getByRole("checkbox", { name: "Done: Untitled" })).toHaveCount(1);
});

test("UC-22 Create an empty Story", async ({ page }) => {
  await signUpAndVerify(page, "uc22");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Part");
  await openNode(page, "Part");
  await addLeaf(page, "Part", "Page");
  await waitForSaved(page);

  await page.goto("/stories");
  const listed = page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Book", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
  await expect(page.getByRole("textbox", { name: "Name of Book", exact: true })).toBeVisible();
  expect(await namesUnder(page, "Book")).toEqual(["Part"]);
  await expect(page.getByRole("checkbox", { name: "Done: Part" })).toHaveCount(0);
  await openNode(page, "Part");
  expect(await namesUnder(page, "Part")).toEqual(["Page"]);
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
    await finishDrag(page, page.getByRole("textbox", { name: "Name of Day", exact: true }));
    await expect(page.getByRole("checkbox", { name: "Done: Day" })).toHaveCount(0);
    await openNode(page, "Day");
  }
  await expect(nodeItem(page, "Kit")).toBeVisible();
  expect(await namesUnder(page, "Day")).toEqual(["Kit"]);
  await openNode(page, "Kit");
  expect(await namesUnder(page, "Kit")).toEqual(["Gear"]);
  await openNode(page, "Gear");
  expect(await namesUnder(page, "Gear")).toEqual(["Untitled"]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Gear")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Gear")).toEqual(["Untitled"]);
  await goBack(page, "Kit");
  await goBack(page, "Day");
  expect(await namesUnder(page, "Day")).toEqual(["Kit"]);
});

test("UC-29 Tick done", async ({ page }) => {
  await signUpAndVerify(page, "uc29");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Act");
  await addLeaf(page, "Book", "Coda");
  await openNode(page, "Act");
  await addLeaf(page, "Act", "First");
  await addLeaf(page, "Act", "Second");
  const doneMark = (name: string) => nodeOnScreen(page, name).getByText("Done", { exact: true });

  await page.getByRole("checkbox", { name: "Done: First" }).check();
  await expect(doneMark("Act")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Done: Second" }).check();
  await expect(doneMark("Act")).toHaveCount(1);
  await goBack(page, "Book");
  await expect(doneMark("Act")).toHaveCount(1);
  await expect(doneMark("Book")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Done: Coda" }).check();
  await expect(doneMark("Book")).toHaveCount(1);

  await openNode(page, "Act");
  await page.getByRole("checkbox", { name: "Done: First" }).uncheck();
  await expect(doneMark("Act")).toHaveCount(0);
  await goBack(page, "Book");
  await expect(doneMark("Act")).toHaveCount(0);
  await expect(doneMark("Book")).toHaveCount(0);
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
  await openNode(page, "Beta");
  await addLeaf(page, "Beta", "Extra");
  await openNode(page, "Extra");
  await page.getByRole("button", { name: "Move out: Extra" }).click();
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Move up: Extra" }).click();
    await page.getByRole("button", { name: "Move in: Extra" }).click();
    await goBack(page, "Opening");
    await goBack(page, "Frame");
  } else {
    await goBack(page, "Frame");
    await startDrag(page, page.getByRole("button", { name: "Drag Extra" }));
    await finishDrag(page, page.getByRole("textbox", { name: "Name of Opening", exact: true }));
  }
  await expect(nodeItem(page, "Extra")).toHaveCount(0);
  await openNode(page, "Opening");
  expect(await namesUnder(page, "Opening")).toEqual(["Untitled", "Extra"]);
  await typeInto(page, "Untitled", words(3));
  await goBack(page, "Frame");
  await openNode(page, "Gamma");
  await typeInto(page, "Untitled", words(5));
  await goBack(page, "Frame");
  await expect(countOf(page, "Frame")).toHaveText(/^8\b/);
  await deleteNode(page, "Gamma");
  await expect(focusedNode(page, "Frame")).toBeVisible();
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Frame")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Frame")).toEqual(["Opening", "Beta"]);
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
  await openNode(page, "Opening");
  expect(await namesUnder(page, "Opening")).toEqual(["Untitled", "Extra"]);
  await goBack(page, "Frame");
  await openNode(page, "Beta");
  expect(await namesUnder(page, "Beta")).toEqual(["Untitled"]);
});

test("UC-31 Leaf to branch and back", async ({ page }) => {
  await signUpAndVerify(page, "uc31");
  await makeStory(page, "Tale");
  await addLeaf(page, "Tale", "Scene");
  const written = words(20);
  await typeInto(page, "Scene", written);
  await textOf(page, "Scene").blur();
  await expect(countOf(page, "Tale")).toHaveText(/^20\b/);

  await openNode(page, "Scene");
  await addLeaf(page, "Scene", "Child");
  await expect(page.getByRole("checkbox", { name: "Done: Scene" })).toHaveCount(0);
  await expect(textOf(page, "Scene")).toHaveValue(written);
  await expect(textOf(page, "Scene")).toHaveAttribute("placeholder", "Notes");
  await goBack(page, "Tale");
  await expect(countOf(page, "Tale")).toHaveText(/^0\b/);

  await openNode(page, "Scene");
  await deleteNode(page, "Child");
  await expect(focusedNode(page, "Scene")).toBeVisible();
  await expect(nodeItem(page, "Child")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Done: Scene" })).toBeVisible();
  await goBack(page, "Tale");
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
