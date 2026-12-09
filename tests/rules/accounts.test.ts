import { describe, expect, it } from "vitest";

import { allowanceRefusalFor, penNameProblem } from "../../src/core/accounts/index";

const REFUSAL = "A Pen name has 1 to 40 characters.";

describe("Account rules", () => {
  it.each([
    ["", REFUSAL],
    ["   ", REFUSAL],
    ["x".repeat(41), REFUSAL],
    ["x".repeat(40), undefined],
    ["  Quill Penhand  ", undefined],
  ])("UC-58 answers a Pen name of %j with %j", (penName, problem) => {
    expect(penNameProblem(penName)).toBe(problem);
  });

  it("UC-46 names the free Plan's Word allowance in its refusal", () => {
    expect(allowanceRefusalFor("free")).toBe("The free plan stores 25,000 words. Delete some words to add more.");
  });
});
