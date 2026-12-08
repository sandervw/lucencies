import { describe, expect, it } from "vitest";

import { penNameProblem } from "../../src/core/accounts/index";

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
});
