import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./account-actions";
import { addLeaf, makeStory } from "./story-actions";
import {
  addBranch,
  finishDrag,
  isPhone,
  makeTemplate,
  namesUnder,
  nodeItem,
  openDetails,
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
  await addBranch(page, "Alpha", "Child");
  expect(await namesUnder(page, "Saga")).toEqual(["Alpha", "Child", "Beta"]);
  expect(await namesUnder(page, "Alpha")).toEqual(["Child"]);
  expect(await namesUnder(page, "Beta")).toEqual([]);
  const tree = page.getByRole("list", { name: "Saga" });
  await expect(tree.getByText(/\d[\d,]*\s*words?\b/i)).toHaveCount(0);
  await expect(tree.getByRole("checkbox")).toHaveCount(0);
  await expect(tree.getByText(/[✓✔]|\bdone\b/i)).toHaveCount(0);
});

test("UC-16 Edit a node", async ({ page }) => {
  await signUpAndVerify(page, "uc16");
  await makeTemplate(page, "Draft");
  await addBranch(page, "Draft", "Scene");
  const nameBox = page.getByRole("textbox", { name: "Name of Scene", exact: true });
  await nameBox.fill("Opening");
  await nameBox.blur();
  await openDetails(page, "Opening");
  await page.getByRole("textbox", { name: "Text of Opening" }).fill("Notes for the opening");
  const weight = page.getByRole("textbox", { name: "Word weight of Opening" });
  await weight.fill("40");
  await weight.blur();
  await waitForSaved(page);

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Name of Opening", exact: true })).toHaveValue("Opening");
  await openDetails(page, "Opening");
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
    await openDetails(page, "Gamma");
    await page.getByRole("button", { name: "Move up: Gamma" }).click();
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Gamma" }));
    await finishDrag(page, nodeItem(page, "Beta"), 0.05);
  }
  expect(await namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma", "Beta"]);
  await expect(nodeItem(nodeItem(page, "Alpha"), "Gamma")).toHaveCount(0);

  if (isPhone(page)) {
    await page.getByRole("button", { name: "Move in: Gamma" }).click();
  } else {
    await startDrag(page, page.getByRole("button", { name: "Drag Gamma" }));
    await finishDrag(page, page.getByRole("textbox", { name: "Name of Alpha", exact: true }));
  }
  await expect(nodeItem(nodeItem(page, "Alpha"), "Gamma")).toBeVisible();
  await waitForSaved(page);

  await page.reload();
  await expect(nodeItem(nodeItem(page, "Alpha"), "Gamma")).toBeVisible();
  expect(await namesUnder(page, "Arc")).toEqual(["Alpha", "Gamma", "Beta"]);
});

test("UC-18 Delete a node", async ({ page }) => {
  await signUpAndVerify(page, "uc18");
  await makeTemplate(page, "Epic");
  await addBranch(page, "Epic", "Doomed");
  await addBranch(page, "Doomed", "Inner");
  await addBranch(page, "Epic", "Keeper");
  await waitForSaved(page);

  if (isPhone(page)) {
    await openDetails(page, "Doomed");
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
  await expect(nodeItem(page, "Doomed")).toHaveCount(0);
  await expect(nodeItem(page, "Inner")).toHaveCount(0);
  await expect(nodeItem(page, "Keeper")).toBeVisible();
  await waitForSaved(page);

  await page.reload();
  await expect(nodeItem(page, "Keeper")).toBeVisible();
  await expect(nodeItem(page, "Doomed")).toHaveCount(0);
  await expect(nodeItem(page, "Inner")).toHaveCount(0);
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
  const storyNodes = await namesUnder(page, "Doomed Plan");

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
  expect(await namesUnder(page, "Doomed Plan")).toEqual(storyNodes);
});

test("UC-20 Depth limits", async ({ page }) => {
  await signUpAndVerify(page, "uc20");
  await makeTemplate(page, "Level1");
  await addBranch(page, "Level1", "Level2");
  await addBranch(page, "Level2", "Level3");
  await addBranch(page, "Level3", "Level4");
  await addBranch(page, "Level4", "Level5");
  await page.getByRole("button", { name: "Add a branch under Level5", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/\b(five|5)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Level5")).toEqual([]);

  await makeStory(page, "Story1");
  await addLeaf(page, "Story1", "Story2");
  await addLeaf(page, "Story2", "Story3");
  await addLeaf(page, "Story3", "Story4");
  await addLeaf(page, "Story4", "Story5");
  await addLeaf(page, "Story5", "Story6");
  await page.getByRole("button", { name: "Add a leaf under Story6", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/\b(six|6)\b[\s-]*levels?/i);
  expect(await namesUnder(page, "Story6")).toEqual([]);
});
