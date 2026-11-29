import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { downloadFrom } from "./file-actions";
import { addLeaf, deleteNode, deleteTree, makeStory, startStoryFromTemplate } from "./story-actions";
import {
  addBranch,
  bin,
  cardHandle,
  createByDrag,
  dragCreateCard,
  endOfList,
  finishDrag,
  focusedNode,
  goBack,
  makeTemplate,
  namesUnder,
  nodeItem,
  openNode,
  openTree,
  startDrag,
  waitForSaved,
} from "./template-actions";

test("UC-14 Create a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc14");
  await page.goto("/templates");
  await page.getByRole("textbox", { name: "New root text", exact: true }).fill("A plan for plots");
  await createByDrag(page, "root", "Plot", "Templates");
  const templates = page.getByRole("list", { name: "Templates", exact: true });
  await expect(templates.getByRole("link", { name: "Plot", exact: true })).toBeVisible();
  await expect(templates.getByRole("textbox", { name: "Text of Plot", exact: true })).toHaveValue("A plan for plots");

  await page.reload();
  await expect(templates.getByRole("textbox", { name: "Text of Plot", exact: true })).toHaveValue("A plan for plots");
  await openTree(page, "Templates", "Plot");
  await expect(page.getByRole("textbox", { name: "Name of Plot", exact: true })).toHaveValue("Plot");
  expect(await namesUnder(page, "Plot")).toEqual([]);
});

test("UC-15 Add branches", async ({ page }) => {
  await signUpAndVerify(page, "uc15");
  await makeTemplate(page, "Saga");
  await addBranch(page, "Saga", "Alpha");
  await addBranch(page, "Saga", "Beta");
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Beta"]);
  const editor = page.getByRole("main");
  await expect(editor.getByText(/\d[\d,]*\s*words?\b/i)).toHaveCount(0);
  await expect(editor.getByRole("checkbox")).toHaveCount(0);
  await expect(editor.getByText(/[✓✔]|\bdone\b/i)).toHaveCount(0);

  await openNode(page, "Alpha");
  await addBranch(page, "Alpha", "Child");
  expect(await namesUnder(page, "Alpha")).toEqual(["Child"]);
  await expect(editor.getByText(/\d[\d,]*\s*words?\b/i)).toHaveCount(0);
  await expect(editor.getByRole("checkbox")).toHaveCount(0);
  await goBack(page, "Saga");
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Beta"]);
  await openNode(page, "Beta");
  expect(await namesUnder(page, "Beta")).toEqual([]);
});

test("UC-16 Edit a node", async ({ page }) => {
  await signUpAndVerify(page, "uc16");
  await makeTemplate(page, "Draft");
  await addBranch(page, "Draft", "Scene");
  await openNode(page, "Scene");
  const nameBox = page.getByRole("textbox", { name: "Name of Scene", exact: true });
  await nameBox.fill("Opening");
  await nameBox.blur();
  await expect(focusedNode(page, "Opening")).toBeVisible();
  await page.getByRole("textbox", { name: "Text of Opening" }).fill("Notes for the opening");
  const weight = page.getByRole("textbox", { name: "Word weight of Opening" });
  await weight.fill("40");
  await weight.blur();
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Opening")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("textbox", { name: "Name of Opening", exact: true })).toHaveValue("Opening");
  await expect(page.getByRole("textbox", { name: "Text of Opening" })).toHaveValue("Notes for the opening");
  await expect(weight).toHaveValue("40");

  for (const refusedWeight of ["0", "101", "abc"]) {
    await weight.fill(refusedWeight);
    await weight.blur();
    await expect(page.getByRole("alert")).toContainText(/word weight/i);
    await expect(weight).toHaveValue("40");
  }
});

test("UC-17 Move a node", async ({ page }) => {
  await signUpAndVerify(page, "uc17");
  await makeTemplate(page, "Arc");
  await addBranch(page, "Arc", "Alpha");
  await addBranch(page, "Arc", "Beta");
  await addBranch(page, "Arc", "Gamma");

  await startDrag(page, cardHandle(page, "Beta"));
  await finishDrag(page, nodeItem(page, "Alpha"), 0.02);
  await expect.poll(() => namesUnder(page, "Arc")).toEqual(["Beta", "Alpha", "Gamma"]);

  await startDrag(page, cardHandle(page, "Beta"));
  await finishDrag(page, endOfList(page));
  await expect.poll(() => namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma", "Beta"]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Arc")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma", "Beta"]);
});

test("UC-18 Delete a node", async ({ page }) => {
  await signUpAndVerify(page, "uc18");
  await makeTemplate(page, "Epic");
  await addBranch(page, "Epic", "Doomed");
  await addBranch(page, "Epic", "Keeper");
  await openNode(page, "Doomed");
  await addBranch(page, "Doomed", "Inner");
  await goBack(page, "Epic");
  await waitForSaved(page);

  await deleteNode(page, "Doomed");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(await namesUnder(page, "Epic")).toEqual(["Keeper"]);

  await openNode(page, "Keeper");
  await startDrag(page, focusedNode(page, "Keeper").getByRole("button", { name: "Drag Keeper", exact: true }));
  await expect(bin(page)).toBeVisible();
  await finishDrag(page, bin(page));
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText("Keeper");
  // A drag swallows clicks briefly after release; press like a hand.
  await confirmation.getByRole("button", { name: "Delete" }).click({ delay: 150 });
  await expect(focusedNode(page, "Epic")).toBeVisible();
  expect(await namesUnder(page, "Epic")).toEqual([]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Epic")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Epic")).toEqual([]);
  const file = await downloadFrom(page, "Export");
  expect(file.text).not.toContain("Inner");
  expect(file.text).not.toContain("Keeper");
});

test("UC-19 Delete a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc19");
  await makeTemplate(page, "Doomed Plan");
  await addBranch(page, "Doomed Plan", "Kept Branch");
  await waitForSaved(page);
  await startStoryFromTemplate(page, "Doomed Plan");
  const storyAddress = page.url();
  await expect(nodeItem(page, "Kept Branch")).toBeVisible({ timeout: 15_000 });
  await makeTemplate(page, "Kept Plan");

  await page.goto("/templates");
  const templates = page.getByRole("list", { name: "Templates", exact: true });
  await expect(templates.getByRole("link", { name: "Doomed Plan" })).toBeVisible();
  await deleteTree(page, "Doomed Plan");
  await expect(templates.getByRole("link", { name: "Doomed Plan" })).toHaveCount(0);
  await expect(templates.getByRole("link", { name: "Kept Plan" })).toBeVisible();

  await page.reload();
  await expect(templates.getByRole("link", { name: "Kept Plan" })).toBeVisible();
  await expect(templates.getByRole("link", { name: "Doomed Plan" })).toHaveCount(0);

  await page.goto("/stories");
  const stories = page.getByRole("list", { name: "Stories", exact: true });
  await expect(stories.getByRole("link", { name: "Doomed Plan" })).toBeVisible();
  await page.goto(storyAddress);
  await expect(page.getByRole("textbox", { name: "Name of Doomed Plan", exact: true })).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Doomed Plan")).toEqual(["Kept Branch"]);
  await openNode(page, "Kept Branch");
  expect(await namesUnder(page, "Kept Branch")).toEqual(["Untitled"]);
});

test("UC-20 Depth limits", async ({ page }) => {
  await signUpAndVerify(page, "uc20");
  await makeTemplate(page, "Level1");
  for (const level of [1, 2, 3, 4]) {
    await addBranch(page, `Level${level}`, `Level${level + 1}`);
    await openNode(page, `Level${level + 1}`);
  }
  await dragCreateCard(page, "branch", "Level6", "Under Level5");
  await expect(page.getByRole("alert")).toContainText(/\b(five|5)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Level5")).toEqual([]);

  await makeStory(page, "Story1");
  for (const level of [1, 2, 3, 4, 5]) {
    await addLeaf(page, `Story${level}`, `Story${level + 1}`);
    await openNode(page, `Story${level + 1}`);
  }
  await dragCreateCard(page, "leaf", "Story7", "Under Story6");
  await expect(page.getByRole("alert")).toContainText(/\b(six|6)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Story6")).toEqual([]);
});
