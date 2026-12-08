import { describe, expect, it } from "vitest";

import {
  NOT_TYPING,
  OPEN_ACHIEVEMENTS,
  newlyEarned,
  pausedTyping,
  takeBeat,
  typed,
  typedSourceOf,
  type TypedSource,
  type Typing,
} from "../../src/core/achievements/index";

const SECOND = 1000;

// One text field and the browser's count of what was typed there.
type Desk = Readonly<{ typing: Typing; text: string }>;
type Key = Readonly<{ gap: number; source: TypedSource }>;

const EMPTY_DESK: Desk = { typing: NOT_TYPING, text: "" };
const QUICK: Key = { gap: 250, source: "typed" };

const changedTo = (desk: Desk, text: string, key: Key): Desk => ({
  text,
  typing: typed(desk.typing, {
    field: "leaf",
    before: desk.text,
    after: text,
    source: key.source,
    at: (desk.typing.lastKeyAt ?? 0) + key.gap,
  }),
});

const typeInto = (desk: Desk, text: string, key = QUICK): Desk =>
  [...text].reduce((state, character) => changedTo(state, state.text + character, key), desk);

const backspace = (desk: Desk, presses: number): Desk =>
  Array.from({ length: presses }).reduce<Desk>((state) => changedTo(state, state.text.slice(0, -1), QUICK), desk);

// What the next beat would claim, after a pause.
const claimOf = (desk: Desk) => takeBeat(pausedTyping(desk.typing));

const earnedWith = (count: string, value: number): string[] =>
  newlyEarned(OPEN_ACHIEVEMENTS, { [count]: value }, new Set()).map((achievement) => achievement.name);

const TEN_WORDS = "one two three four five six seven eight nine ten";

describe("Typing rules", () => {
  it.each([
    ["insertText", "typed"],
    ["insertCompositionText", "typed"],
    ["insertParagraph", "typed"],
    ["insertLineBreak", "typed"],
    ["deleteContentBackward", "typed"],
    ["deleteWordForward", "typed"],
    ["insertFromPaste", "other"],
    ["insertFromDrop", "other"],
    ["historyUndo", "other"],
    ["formatBold", "other"],
    [undefined, "other"],
  ])("UC-74 reads the input %s as %s", (inputType, source) => {
    expect(typedSourceOf(inputType)).toBe(source);
  });

  it.each([
    ["UC-73 three words", "one two three", 3],
    ["UC-73 a word still being typed", "one two thr", 3],
    ["UC-75 one word ten times", "tree ".repeat(10), 1],
    ["UC-75 one character repeated", "aaaaaa bbbb", 0],
    ["UC-75 no vowel", "sdfgh qwrt", 0],
    ["UC-75 short words with no vowel", "hmm by 42", 3],
  ])("%s: typing %j counts %i", (_, text, words) => {
    expect(claimOf(typeInto(EMPTY_DESK, text)).typedWords).toBe(words);
  });

  it("UC-74 counts nothing for a paste, and nothing for a word finished after one", () => {
    const pasted = changedTo(EMPTY_DESK, `${TEN_WORDS} elev`, { gap: 250, source: "other" });

    expect(claimOf(pasted).typedWords).toBe(0);
    expect(claimOf(typeInto(pasted, "en twelve")).typedWords).toBe(1);
  });

  it("UC-76 keeps deleted words counted", () => {
    const written = typeInto(EMPTY_DESK, TEN_WORDS);
    const emptied = backspace(written, TEN_WORDS.length);

    expect(emptied.text).toBe("");
    expect(claimOf(typeInto(emptied, TEN_WORDS.toUpperCase())).typedWords).toBe(20);
    expect(earnedWith("typedWords", 20)).toEqual(["First word", "First line"]);
  });

  it("UC-77 runs Writing time while keys come ten seconds apart or less", () => {
    const steady = typeInto(EMPTY_DESK, "a steady hand", { gap: 5 * SECOND, source: "typed" });
    const atTheGap = typeInto(EMPTY_DESK, "slow", { gap: 10 * SECOND, source: "typed" });

    expect(claimOf(steady).activeMilliseconds).toBe(12 * 5 * SECOND);
    expect(claimOf(atTheGap).activeMilliseconds).toBe(3 * 10 * SECOND);
    expect(earnedWith("writingMilliseconds", 60 * SECOND)).toEqual(["Moment"]);
  });

  it("UC-78 stops the clock after a longer gap", () => {
    const halting = ["one ", "two ", "three ", "four ", "five "].reduce(
      (desk, word) => typeInto(changedTo(desk, desk.text + word[0], { gap: 20 * SECOND, source: "typed" }), word.slice(1)),
      EMPTY_DESK,
    );

    expect(claimOf(halting)).toMatchObject({ typedWords: 5, activeMilliseconds: 19 * 250 });
    expect(earnedWith("writingMilliseconds", 60 * SECOND - 1)).toEqual([]);
  });
});
