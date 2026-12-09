// The browser's own count of Writing time and Typed words.

/** Writing time runs while keys come this close together. */
export const TYPING_GAP_MILLISECONDS = 10_000;

/** Typing with no pause still saves, and sends a beat, this often. */
export const LONGEST_HELD_MILLISECONDS = 5000;

/** Whether a change was typed, or came whole: a paste, a drop. */
export type TypedSource = "typed" | "other";

/** One change to a field of a Story, timed by the browser. */
export type Keystroke = Readonly<{ field: string; before: string; after: string; source: TypedSource; at: number }>;

/** A browser's unsent time and words, and the word being typed. */
export type Typing = Readonly<{
  lastKeyAt: number | undefined;
  activeMilliseconds: number;
  words: number;
  field: string | undefined;
  /** Where the word being typed ends in its field. */
  runEnd: number;
  run: string;
  isRunCounted: boolean;
  /** True when a space or the field's end follows the run. */
  isRunClosed: boolean;
  previousWord: string;
}>;

/** A browser that has typed nothing. */
export const NOT_TYPING: Typing = {
  lastKeyAt: undefined,
  activeMilliseconds: 0,
  words: 0,
  field: undefined,
  runEnd: 0,
  run: "",
  isRunCounted: false,
  isRunClosed: true,
  previousWord: "",
};

const TYPED_INPUT = /^(insertText|insertCompositionText|insertLineBreak|insertParagraph|delete)/;

/** Read a browser's input type; a missing one was not typed. */
export function typedSourceOf(inputType: string | undefined): TypedSource {
  return inputType !== undefined && TYPED_INPUT.test(inputType) ? "typed" : "other";
}

const isSpace = (character: string | undefined): boolean => character === undefined || /\s/.test(character);

const lettersOf = (word: string): string => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

const isOneCharacterRepeated = (word: string): boolean => word.length > 1 && new Set(word).size === 1;

const hasNoVowel = (word: string): boolean => /^[a-z]{4,}$/.test(word) && !/[aeiouy]/.test(word);

// Keyboard mash and a repeat of the last word count for nothing.
function isCountedWord(word: string, previousWord: string): boolean {
  const letters = lettersOf(word);
  if (letters === "" || letters === lettersOf(previousWord)) {
    return false;
  }
  return !isOneCharacterRepeated(letters) && !hasNoVowel(letters);
}

function clocked(typing: Typing, keyTime: number): Typing {
  const gap = keyTime - (typing.lastKeyAt ?? Number.NEGATIVE_INFINITY);
  const isRunning = gap >= 0 && gap <= TYPING_GAP_MILLISECONDS;
  return { ...typing, lastKeyAt: keyTime, activeMilliseconds: typing.activeMilliseconds + (isRunning ? gap : 0) };
}

// The words once the run is counted; a run counts once.
function wordsWithRun(typing: Typing): number {
  const counts = !typing.isRunCounted && isCountedWord(typing.run, typing.previousWord);
  return typing.words + (counts ? 1 : 0);
}

// A typed space ends the word.
function withWordEnded(typing: Typing): Typing {
  if (typing.run === "") {
    return typing;
  }
  return { ...typing, words: wordsWithRun(typing), previousWord: typing.run, run: "", isRunCounted: false };
}

/** After a pause: a word typed to its end counts now. */
export function pausedTyping(typing: Typing): Typing {
  const isWholeWord = typing.run !== "" && typing.isRunClosed && !typing.isRunCounted;
  if (!isWholeWord) {
    return typing;
  }
  return { ...typing, words: wordsWithRun(typing), isRunCounted: true };
}

// The caret moved: a whole word counts, a part is dropped.
const withRunLeft = (typing: Typing): Typing => ({ ...pausedTyping(typing), run: "", isRunCounted: false });

type Change = Readonly<{ start: number; removedLength: number; added: string }>;

// What one keystroke took out and put in, and where.
function changeBetween(before: string, after: string): Change {
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before[start] === after[start]) {
    start += 1;
  }
  let kept = 0;
  while (kept < shorter - start && before[before.length - 1 - kept] === after[after.length - 1 - kept]) {
    kept += 1;
  }
  return { start, removedLength: before.length - start - kept, added: after.slice(start, after.length - kept) };
}

// A deleted word stays counted; an emptied run starts afresh.
function withRemoved(typing: Typing, removedLength: number): Typing {
  if (removedLength === 0) {
    return typing;
  }
  const counted = pausedTyping(typing);
  const run = counted.run.slice(0, Math.max(0, counted.run.length - removedLength));
  return { ...counted, run, isRunCounted: run !== "" && counted.isRunCounted };
}

// A run begun inside a word never counts.
function withCharacter(typing: Typing, character: string, characterBefore: string | undefined): Typing {
  if (isSpace(character)) {
    return withWordEnded(typing);
  }
  const isRunCounted = typing.run === "" ? !isSpace(characterBefore) : typing.isRunCounted;
  return { ...typing, run: typing.run + character, isRunCounted };
}

/** Take in one keystroke: its time, and any word it ends. */
export function typed(typing: Typing, keystroke: Keystroke): Typing {
  const timed = clocked(typing, keystroke.at);
  if (keystroke.source === "other") {
    return { ...withRunLeft(timed), field: undefined };
  }
  const change = changeBetween(keystroke.before, keystroke.after);
  const isAtRunEnd = timed.field === keystroke.field && change.start + change.removedLength === timed.runEnd;
  const trimmed = withRemoved(isAtRunEnd ? timed : withRunLeft(timed), change.removedLength);
  const written = change.added
    .split("")
    .reduce(
      (state, character, index) => withCharacter(state, character, keystroke.after[change.start + index - 1]),
      trimmed,
    );
  const runEnd = change.start + change.added.length;
  return { ...written, field: keystroke.field, runEnd, isRunClosed: isSpace(keystroke.after[runEnd]) };
}

/** What a beat may claim, and the typing left after it. */
export type TakenBeat = Readonly<{ activeMilliseconds: number; typedWords: number; typing: Typing }>;

/** Take the unsent time and words to send with a save. */
export function takeBeat(typing: Typing): TakenBeat {
  const activeMilliseconds = Math.floor(typing.activeMilliseconds);
  return {
    activeMilliseconds,
    typedWords: typing.words,
    typing: { ...typing, activeMilliseconds: typing.activeMilliseconds - activeMilliseconds, words: 0 },
  };
}
