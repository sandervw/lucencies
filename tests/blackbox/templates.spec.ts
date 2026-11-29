import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { downloadFrom } from "./file-actions";
import { addLeaf, makeStory } from "./story-actions";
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
  startDrag,
  waitForSaved,
} from "./template-actions";

test("UC-14 Create a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc14");
  await makeTemplate(page, "Plot");
  await page.goto("/templates");
  const listed = page.getByRole("list", { name: "Templates" }).getByRole("link", { name: "Plot", exact: true });
  await expect(listed).toBeVisible();
  await listed.click();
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

  if (isPhone(page)) {
    await openNode(page, "Beta");
    await page.getByRole("button", { name: "Move up: Beta" }).click();
    await goBack(page, "Arc");
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Beta" }));
    await finishDrag(page, nodeItem(page, "Alpha"), 0.02);
  }
  expect(await namesUnder(page, "Arc")).toEqual(["Beta", "Alpha", "Gamma"]);

  if (isPhone(page)) {
    await openNode(page, "Beta");
    await page.getByRole("button", { name: "Move down: Beta" }).click();
    await page.getByRole("button", { name: "Move in: Beta" }).click();
    await goBack(page, "Alpha");
    await goBack(page, "Arc");
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Beta" }));
    await finishDrag(page, page.getByRole("textbox", { name: "Name of Alpha", exact: true }));
  }
  await expect(nodeItem(page, "Beta")).toHaveCount(0);
  expect(await namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma"]);
  await openNode(page, "Alpha");
  expect(await namesUnder(page, "Alpha")).toEqual(["Beta"]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Alpha")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Alpha")).toEqual(["Beta"]);
  await goBack(page, "Arc");
  expect(await namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma"]);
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

  if (isPhone(page)) {
    await openNode(page, "Doomed");
    await page.getByRole("button", { name: "Delete Doomed" }).click();
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Doomed" }));
    const bin = page.getByLabel("Bin", { exact: true });
    await expect(bin).toBeVisible();
    await finishDrag(page, bin);
  }
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText("Doomed");
  // A drag swallows clicks briefly after release; press like a hand.
  await confirmation.getByRole("button", { name: "Delete" }).click({ delay: 150 });
  await expect(focusedNode(page, "Epic")).toBeVisible();
  expect(await namesUnder(page, "Epic")).toEqual(["Keeper"]);
  await waitForSaved(page);

  await page.reload();
  await expect(focusedNode(page, "Epic")).toBeVisible({ timeout: 15_000 });
  expect(await namesUnder(page, "Epic")).toEqual(["Keeper"]);
  const file = await downloadFrom(page, "Export");
  expect(file.text).not.toContain("Inner");
});

test("UC-19 Delete a Template", async ({ page }) => {
  await signUpAndVerify(page, "uc19");
  await makeTemplate(page, "Doomed Plan");
  await addBranch(page, "Doomed Plan", "Kept Branch");
  await waitForSaved(page);
  await makeTemplate(page, "Kept Plan");
  await page.goto("/templates");
  const templates = page.getByRole("list", { name: "Templates" });
  const doomedRow = templates.getByRole("listitem").filter({ hasText: "Doomed Plan" });
  await doomedRow.getByRole("button", { name: "Start a Story" }).click();
  await expect(page).toHaveURL(/\/stories\/.+/);
  const storyAddress = page.url();
  await expect(nodeItem(page, "Kept Branch")).toBeVisible({ timeout: 15_000 });

  await page.goto("/templates");
  await doomedRow.getByRole("button", { name: "Delete" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText("Doomed Plan");
  await confirmation.getByRole("button", { name: "Delete" }).click();
  await expect(templates.getByRole("link", { name: "Doomed Plan" })).toHaveCount(0);
  await expect(templates.getByRole("link", { name: "Kept Plan" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: "Kept Plan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Doomed Plan" })).toHaveCount(0);

  await page.goto("/stories");
  await expect(page.getByRole("list", { name: "Stories" }).getByRole("link", { name: "Doomed Plan" })).toBeVisible();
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
  await page.getByRole("button", { name: "Add a branch under Level5", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/\b(five|5)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Level5")).toEqual([]);

  await makeStory(page, "Story1");
  for (const level of [1, 2, 3, 4, 5]) {
    await addLeaf(page, `Story${level}`, `Story${level + 1}`);
    await openNode(page, `Story${level + 1}`);
  }
  await page.getByRole("button", { name: "Add a leaf under Story6", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/\b(six|6)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Story6")).toEqual([]);
});
