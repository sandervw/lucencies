import { expect, test } from "@playwright/test";
import {
  bin,
  cardHandle,
  childList,
  confirmDelete,
  createByDrag,
  downloadFrom,
  drag,
  dragFromList,
  fieldOf,
  fillField,
  focusedNode,
  goBack,
  importFile,
  listed,
  namesUnder,
  openNode,
  openTree,
  signUpAndVerify,
  waitForSaved,
} from "./actions";

test("Templates: create, branch, edit, move, delete, export, import", async ({ page }) => {
  await signUpAndVerify(page, "templates");
  const templates = listed(page, "Templates");

  await test.step("UC-14 Create a Template", async () => {
    await page.goto("/templates");
    await page.getByRole("textbox", { name: "New root text", exact: true }).fill("A plan for plots");
    await createByDrag(page, "root", "Plot", "Templates");
    await expect(fieldOf(page, "Text", "Plot")).toHaveText("A plan for plots");
    await openTree(page, "Templates", "Plot");
    expect(await namesUnder(page)).toEqual([]);
  });

  await test.step("UC-15 Add branches", async () => {
    for (const name of ["Alpha", "Beta", "Gamma"]) await createByDrag(page, "branch", name, "Under Plot");
    await openNode(page, "Alpha");
    await createByDrag(page, "branch", "Child", "Under Alpha");
    expect(await namesUnder(page)).toEqual(["Child"]);
    await expect(page.getByRole("main").getByText(/\d\s*words?\b/i)).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("checkbox")).toHaveCount(0);
  });

  await test.step("UC-16 Edit a node", async () => {
    await fillField(fieldOf(page, "Name", "Alpha"), "Opening");
    await fieldOf(page, "Text", "Opening").fill("Notes for the opening");
    const weight = fieldOf(page, "Word weight", "Opening");
    await fillField(weight, "40");
    await fillField(weight, "abc");
    await expect(page.getByRole("alert")).toContainText(/word weight/i);
    await expect(weight).toHaveValue("40");
    await waitForSaved(page);
    await page.reload();
    await expect(fieldOf(page, "Name", "Opening")).toHaveValue("Opening");
    await expect(fieldOf(page, "Text", "Opening")).toHaveText("Notes for the opening");
    await expect(weight).toHaveValue("40");
    await goBack(page, "Plot");
  });

  await test.step("UC-17 Move a node", async () => {
    await drag(page, cardHandle(page, "Beta"), childList(page).getByRole("listitem", { name: "Opening", exact: true }), 0.02);
    await expect.poll(() => namesUnder(page)).toEqual(["Beta", "Opening", "Gamma"]);
    await drag(page, cardHandle(page, "Beta"), childList(page).getByRole("button", { name: "Place here", exact: true }).last());
    await expect.poll(() => namesUnder(page)).toEqual(["Opening", "Gamma", "Beta"]);
    await waitForSaved(page);
    await page.reload();
    await expect.poll(() => namesUnder(page)).toEqual(["Opening", "Gamma", "Beta"]);
  });

  await test.step("UC-18 Delete a node", async () => {
    await drag(page, cardHandle(page, "Opening"), bin(page));
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect.poll(() => namesUnder(page)).toEqual(["Gamma", "Beta"]);
    await openNode(page, "Gamma");
    await drag(page, focusedNode(page, "Gamma").getByRole("button", { name: "Drag Gamma", exact: true }), bin(page));
    await confirmDelete(page, "Gamma");
    await expect(focusedNode(page, "Plot")).toBeVisible();
    await expect.poll(() => namesUnder(page)).toEqual(["Beta"]);
    await waitForSaved(page);
  });

  await test.step("UC-41, UC-42, UC-43 Export and import a Template", async () => {
    const file = await downloadFrom(page, "Export");
    expect(file.name).toBe("Plot.json");
    expect(file.text).not.toContain("Child");
    await page.goto("/templates");
    await importFile(page, "notes.json", "These are plain notes, not JSON.");
    await expect(page.getByRole("alert")).toContainText(/json/i);
    await importFile(page, file.name, file.text);
    await expect(templates).toHaveCount(2);
    await templates.last().click();
    await expect.poll(() => namesUnder(page)).toEqual(["Beta"]);
  });

  await test.step("UC-19 Delete a Template", async () => {
    await page.goto("/templates");
    await dragFromList(page, "Plot", bin(page));
    await confirmDelete(page, "Plot");
    await expect(templates).toHaveCount(1);
  });
});
