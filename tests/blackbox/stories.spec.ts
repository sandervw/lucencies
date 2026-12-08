import { expect, type Locator, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { expectWordTotal } from "./billing-actions";
import { openAsAnyone, publishStory, setPenName, useOwnReadAddress } from "./sharing-actions";
import {
  addLeaf,
  countOf,
  deleteNode,
  deleteTree,
  makeStory,
  nodeOnScreen,
  setStoryLimit,
  startStoryFromTemplate,
  textOf,
  typeInto,
  words,
} from "./story-actions";
import {
  addBranch,
  cardHandle,
  finishDrag,
  focusedNode,
  goBack,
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
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Beta"]);
  await expect(countOf(page, "Saga")).toHaveText(/^0 words/);
  await expect(textOf(page, "Alpha")).toHaveText("Notes on alpha");
  // The copied weights show as each branch's share of the limit.
  await setStoryLimit(page, 1000);
  await expect(countOf(page, "Alpha")).toHaveText(/\/\s*600 words/);
  await expect(countOf(page, "Beta")).toHaveText(/\/\s*400 words/);

  await openNode(page, "Alpha");
  expect(await namesUnder(page, "Alpha")).toEqual(["Inner"]);
  await openNode(page, "Inner");
  expect(await namesUnder(page, "Inner")).toEqual(["Untitled"]);
  await expect(page.getByRole("checkbox", { name: "Done: Untitled" })).toHaveCount(1);
  await goBack(page, "Alpha");
  await goBack(page, "Saga");
  await openNode(page, "Beta");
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
  const listed = page.getByRole("list", { name: "Stories", exact: true }).getByRole("link", { name: "Book", exact: true });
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
  await openNode(page, "Gear");
  await addBranch(page, "Gear", "Bolt");
  await waitForSaved(page);
  await makeStory(page, "Trip");
  await addLeaf(page, "Trip", "Day");
  await waitForSaved(page);

  await openNode(page, "Day");
  await startDrag(page, page.getByRole("button", { name: "Drag Template Gear", exact: true }));
  await finishDrag(page, page.getByRole("list", { name: "Under Day", exact: true }));
  await expect(nodeItem(page, "Gear")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done: Day" })).toHaveCount(0);
  expect(await namesUnder(page, "Day")).toEqual(["Gear"]);
  await openNode(page, "Gear");
  expect(await namesUnder(page, "Gear")).toEqual(["Bolt"]);
  await openNode(page, "Bolt");
  expect(await namesUnder(page, "Bolt")).toEqual(["Untitled"]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Bolt")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Bolt")).toEqual(["Untitled"]);
  await goBack(page, "Gear");
  await goBack(page, "Day");
  expect(await namesUnder(page, "Day")).toEqual(["Gear"]);
});

test("UC-29 Tick done", async ({ page }) => {
  await signUpAndVerify(page, "uc29");
  await makeStory(page, "Book");
  await addLeaf(page, "Book", "Act");
  await addLeaf(page, "Book", "Coda");
  await openNode(page, "Act");
  await addLeaf(page, "Act", "First");
  await addLeaf(page, "Act", "Second");
  // A node's own Done mark, not its children's.
  const doneMark = (name: string) => nodeOnScreen(page, name).locator(":scope > :not(ul)").getByText("Done", { exact: true });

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

  await openNode(page, "Alpha");
  const alphaName = page.getByRole("textbox", { name: "Name of Alpha", exact: true });
  await alphaName.fill("Opening");
  await alphaName.blur();
  await typeInto(page, "Untitled", words(3));
  await goBack(page, "Frame");
  await openNode(page, "Beta");
  await addLeaf(page, "Beta", "Added");
  await startDrag(page, cardHandle(page, "Added"));
  await finishDrag(page, nodeItem(page, "Untitled"), 0.02);
  await expect.poll(() => namesUnder(page, "Beta")).toEqual(["Added", "Untitled"]);
  await goBack(page, "Frame");
  await openNode(page, "Gamma");
  await typeInto(page, "Untitled", words(5));
  await goBack(page, "Frame");
  await expect(countOf(page, "Frame")).toHaveText(/^8\b/);
  await deleteNode(page, "Gamma");
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Frame")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Frame")).toEqual(["Opening", "Beta"]);
  await expect(countOf(page, "Frame")).toHaveText(/^3\b/);
  await openNode(page, "Beta");
  expect(await namesUnder(page, "Beta")).toEqual(["Added", "Untitled"]);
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
  await expect(textOf(page, "Scene")).toHaveText(written);
  await expect(textOf(page, "Scene")).toHaveAttribute("aria-placeholder", "Notes");
  await goBack(page, "Tale");
  await expect(countOf(page, "Tale")).toHaveText(/^0\b/);

  await openNode(page, "Scene");
  await deleteNode(page, "Child");
  await expect(focusedNode(page, "Scene")).toBeVisible();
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
  await expectWordTotal(page, 3);

  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories", exact: true });
  await expect(stories.getByRole("link", { name: "Gone", exact: true })).toBeVisible();
  await deleteTree(page, "Gone");
  await expect(stories.getByRole("link", { name: "Gone", exact: true })).toHaveCount(0);
  await expect(stories.getByRole("link", { name: "Kept", exact: true })).toBeVisible();

  await page.reload();
  await expect(stories.getByRole("link", { name: "Kept", exact: true })).toBeVisible();
  await expect(stories.getByRole("link", { name: "Gone", exact: true })).toHaveCount(0);
  await expectWordTotal(page, 0);
});

test("UC-95 Bold and italics", async ({ page }) => {
  await signUpAndVerify(page, "uc95");
  await makeStory(page, "Tale");
  await addLeaf(page, "Tale", "Scene");
  const box = textOf(page, "Scene");
  await typeInto(page, "Scene", "**strong** *soft* plain ");
  await box.press("Control+b");
  await box.pressSequentially("loud", { delay: 40 });
  await box.press("Control+b");
  await box.pressSequentially(" last", { delay: 40 });
  await box.press("Control+Shift+ArrowLeft");
  await box.press("Control+i");
  const expectLook = async () => {
    await expect(box).toHaveText("strong soft plain loud last");
    await expect(box.locator("strong")).toHaveText(["strong", "loud"]);
    await expect(box.locator("em")).toHaveText(["soft", "last"]);
    await expect(countOf(page, "Scene")).toHaveText(/^5\b/);
  };
  await expectLook();
  await box.blur();
  await waitForSaved(page);
  await page.reload();
  await expectLook();

  await makeTemplate(page, "Plan");
  await addBranch(page, "Plan", "Part");
  await typeInto(page, "Part", "_quiet_");
  await textOf(page, "Part").blur();
  await waitForSaved(page);
  await page.reload();
  await expect(textOf(page, "Part").locator("em")).toHaveText("quiet");
  await expect(textOf(page, "Part")).toHaveText("quiet");
});

test("UC-96 Lists", async ({ page, browser }) => {
  await signUpAndVerify(page, "uc96");
  await useOwnReadAddress(page);
  await setPenName(page, "List Keeper");
  await makeStory(page, "Errands");
  await addLeaf(page, "Errands", "Basket");
  const box = textOf(page, "Basket");
  await typeInto(page, "Basket", "- apples");
  await box.press("Enter");
  await box.pressSequentially("pears", { delay: 40 });
  await box.press("Enter");
  await box.press("Enter");
  await box.pressSequentially("1. first", { delay: 40 });
  await box.press("Enter");
  await box.pressSequentially("second", { delay: 40 });
  await box.press("Enter");
  await box.press("Enter");
  await box.pressSequentially("**done**", { delay: 40 });
  const expectLook = async (shown: Locator) => {
    await expect(shown.getByRole("list").filter({ hasText: "apples" }).getByRole("listitem")).toHaveText(["apples", "pears"]);
    await expect(shown.getByRole("list").filter({ hasText: "first" }).getByRole("listitem")).toHaveText(["first", "second"]);
    await expect(shown.locator("strong")).toHaveText("done");
    await expect(shown).not.toContainText("*");
  };
  await expectLook(box);
  await expect(countOf(page, "Basket")).toHaveText(/^5\b/);
  await box.blur();

  const link = await publishStory(page);
  const reader = await openAsAnyone(browser);
  await reader.goto(link);
  await expectLook(reader.getByRole("main"));
});
