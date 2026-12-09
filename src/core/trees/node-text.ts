// A Node's text as Markdown lines: lists, bold, italics, and its words.

/** A run of text and its emphases. */
export type Span = Readonly<{ text: string; isBold: boolean; isItalic: boolean }>;

/** One line of text, or one list item. */
export type Line = readonly Span[];

/** What a block of lines shows as. */
export type BlockKind = "paragraph" | "bullets" | "numbers";

/** Lines of one kind in a row; numbers count up from start. */
export type Block = Readonly<{ kind: BlockKind; lines: readonly Line[]; start: number }>;

type Emphasis = "bold" | "italic";

type LineMatch = Readonly<{ kind: BlockKind; number: number; content: string }>;

// How a list item starts; the reader and the writer share these.
const BULLET_START = /^[-*+] /;
const ITEM_NUMBER = String.raw`(\d{1,9})`;
const NUMBER_START = new RegExp(String.raw`^${ITEM_NUMBER}\. `);
const BULLET = new RegExp(`${BULLET_START.source}(.*)$`);
const NUMBERED = new RegExp(`${NUMBER_START.source}(.*)$`);
// A scene break like "* * *" stays text, never a list.
const RULE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
const ESCAPED_BULLET = /^\\([-+] )/;
const ESCAPED_NUMBER = new RegExp(String.raw`^${ITEM_NUMBER}\\\. `);
const SPACE = /\s/;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const PUNCTUATION = /[!-/:-@[-`{-~]/;
const ESCAPABLE = new Set(["\\", "*", "_"]);
const DELIMITERS: Readonly<Record<Emphasis, string>> = { bold: "**", italic: "*" };

function lineMatchOf(line: string): LineMatch {
  const bullet = RULE.test(line) ? null : BULLET.exec(line);
  if (bullet !== null) return { kind: "bullets", number: 1, content: bullet[1] ?? "" };
  const numbered = NUMBERED.exec(line);
  if (numbered !== null) return { kind: "numbers", number: Number(numbered[1]), content: numbered[2] ?? "" };
  return { kind: "paragraph", number: 1, content: line.replace(ESCAPED_BULLET, "$1").replace(ESCAPED_NUMBER, "$1. ") };
}

// A run of * or _ that may open or close emphases.
type Run = {
  readonly character: string;
  readonly count: number;
  readonly canOpen: boolean;
  readonly canClose: boolean;
  readonly closes: Emphasis[];
  readonly opens: Opener[];
};
type Opener = { readonly emphasis: Emphasis; readonly run: Run; isMatched: boolean };
type Token = string | Run;

const isSpaceOrEdge = (character: string | undefined): boolean => character === undefined || SPACE.test(character);
const isLetterOrDigit = (character: string | undefined): boolean => character !== undefined && LETTER_OR_DIGIT.test(character);

function runAt(content: string, index: number): Run {
  const character = content[index] ?? "";
  let count = 1;
  while (content[index + count] === character) count += 1;
  const before = content[index - 1];
  const after = content[index + count];
  // An underscore inside a word stays text.
  const isUnderscore = character === "_";
  const canOpen = !isSpaceOrEdge(after) && !(isUnderscore && isLetterOrDigit(before));
  const canClose = !isSpaceOrEdge(before) && !(isUnderscore && isLetterOrDigit(after));
  return { character, count, canOpen, canClose, closes: [], opens: [] };
}

function tokensOf(content: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < content.length) {
    const character = content[index] ?? "";
    const next = content[index + 1];
    const isEscape = character === "\\" && next !== undefined && ESCAPABLE.has(next);
    if (isEscape) {
      tokens.push(next);
      index += 2;
    } else if (character === "*" || character === "_") {
      const run = runAt(content, index);
      tokens.push(run);
      index += run.count;
    } else {
      tokens.push(character);
      index += 1;
    }
  }
  return tokens;
}

const sizeOf = (emphasis: Emphasis): number => DELIMITERS[emphasis].length;

// Close what the run can, innermost first; returns the characters left.
function closeWith(run: Run, stack: Opener[]): number {
  let left = run.count;
  let top = stack.at(-1);
  const closesTop = (opener: Opener | undefined): opener is Opener =>
    opener !== undefined && opener.run.character === run.character && sizeOf(opener.emphasis) <= left;
  while (run.canClose && closesTop(top)) {
    top.isMatched = true;
    run.closes.push(top.emphasis);
    left -= sizeOf(top.emphasis);
    stack.pop();
    top = stack.at(-1);
  }
  return left;
}

function openWith(run: Run, left: number, stack: Opener[]): void {
  let rest = left;
  while (run.canOpen && rest > 0) {
    const opener: Opener = { emphasis: rest >= 2 ? "bold" : "italic", run, isMatched: false };
    run.opens.push(opener);
    stack.push(opener);
    rest -= sizeOf(opener.emphasis);
  }
}

function spansOf(content: string): Span[] {
  const tokens = tokensOf(content);
  const stack: Opener[] = [];
  for (const token of tokens) {
    if (typeof token !== "string") openWith(token, closeWith(token, stack), stack);
  }
  const depth = { bold: 0, italic: 0 };
  const spans: Span[] = [];
  const add = (text: string) => {
    const isBold = depth.bold > 0;
    const isItalic = depth.italic > 0;
    const last = spans.at(-1);
    const hasSameEmphases = last?.isBold === isBold && last.isItalic === isItalic;
    if (last !== undefined && hasSameEmphases) {
      spans[spans.length - 1] = { ...last, text: last.text + text };
    } else if (text !== "") spans.push({ text, isBold, isItalic });
  };
  for (const token of tokens) {
    if (typeof token === "string") {
      add(token);
      continue;
    }
    token.closes.forEach((emphasis) => (depth[emphasis] -= 1));
    const opened = token.opens.filter((opener) => opener.isMatched);
    const used = [...token.closes, ...opened.map((opener) => opener.emphasis)].reduce((sum, emphasis) => sum + sizeOf(emphasis), 0);
    add(token.character.repeat(token.count - used));
    opened.forEach((opener) => (depth[opener.emphasis] += 1));
  }
  return spans;
}

/** Read a Node's text into blocks; text it cannot read stays text. */
export function blocksOf(text: string): Block[] {
  if (text === "") return [];
  const blocks: { kind: BlockKind; lines: Line[]; start: number }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = lineMatchOf(line);
    const current = blocks.at(-1);
    if (current?.kind === match.kind) current.lines.push(spansOf(match.content));
    else blocks.push({ kind: match.kind, lines: [spansOf(match.content)], start: match.number });
  }
  return blocks;
}

const isSpace = (character: string | undefined): boolean => character !== undefined && SPACE.test(character);

// A star between spaces, or an underscore inside a word, reads as text.
function isEmphasisCharacter(character: string, before: string | undefined, after: string | undefined): boolean {
  if (character === "*") return !(isSpace(before) && isSpace(after));
  if (character === "_") return !(isLetterOrDigit(before) && isLetterOrDigit(after));
  return false;
}

// Escape what would read as an emphasis; keep "3 * 4" and snake_case plain.
function escaped(core: string): string {
  return [...core]
    .map((character, index, characters) => {
      const after = characters[index + 1];
      const isBackslashEscape = character === "\\" && (after === undefined || PUNCTUATION.test(after));
      return isBackslashEscape || isEmphasisCharacter(character, characters[index - 1], after) ? `\\${character}` : character;
    })
    .join("");
}

const emphasesOf = (span: Span): Emphasis[] => [...(span.isBold ? ["bold" as const] : []), ...(span.isItalic ? ["italic" as const] : [])];

const opening = (emphases: readonly Emphasis[]): string => emphases.map((emphasis) => DELIMITERS[emphasis]).join("");

const closing = (emphases: readonly Emphasis[]): string => opening([...emphases].reverse());

const startsWith = (emphases: readonly Emphasis[], start: readonly Emphasis[]): boolean =>
  start.every((emphasis, index) => emphases[index] === emphasis);

type Change = Readonly<{ before: string; after: string; open: Emphasis[] }>;

// The delimiters around a space that move open emphases to the wanted ones.
function changeTo(open: Emphasis[], wanted: readonly Emphasis[], textBefore: string): Change {
  const isNarrowing = startsWith(open, wanted);
  if (isNarrowing) return { before: closing(open.slice(wanted.length)), after: "", open: open.slice(0, wanted.length) };
  // An opener after a space can never close an emphasis.
  const added = wanted.filter((emphasis) => !open.includes(emphasis));
  const isSpaceBefore = isSpaceOrEdge(textBefore.at(-1));
  const isWidening = isSpaceBefore && open.every((emphasis) => wanted.includes(emphasis));
  if (isWidening) return { before: "", after: opening(added), open: [...open, ...added] };
  return { before: closing(open), after: opening(wanted), open: [...wanted] };
}

// Emphases open and close against the text, never against spaces.
function lineText(line: Line): string {
  let open: Emphasis[] = [];
  let out = "";
  let heldSpace = "";
  for (const span of line) {
    const [, lead = "", core = "", trail = ""] = /^(\s*)(.*?)(\s*)$/s.exec(span.text) ?? [];
    if (core === "") {
      heldSpace += span.text;
      continue;
    }
    const space = heldSpace + lead;
    const change = changeTo(open, emphasesOf(span), out + space);
    out += change.before + space + change.after + escaped(core);
    open = change.open;
    heldSpace = trail;
  }
  return out + closing(open) + heldSpace;
}

// A scene break stays as typed; a would-be list item gets a backslash.
function paragraphLineText(line: Line): string {
  const plain = plainTextOf(line);
  const isPlain = line.every((span) => !span.isBold && !span.isItalic);
  if (isPlain && RULE.test(plain)) return plain;
  const text = lineText(line);
  if (BULLET_START.test(text)) return `\\${text}`;
  return text.replace(NUMBER_START, "$1\\. ");
}

// An item that would read as a scene break takes a star.
function bulletText(line: Line): string {
  const text = `- ${lineText(line)}`;
  return RULE.test(text) ? `* ${lineText(line)}` : text;
}

function blockText(block: Block): string {
  if (block.kind === "bullets") return block.lines.map(bulletText).join("\n");
  if (block.kind === "numbers") return block.lines.map((line, index) => `${block.start + index}. ${lineText(line)}`).join("\n");
  return block.lines.map(paragraphLineText).join("\n");
}

/** Write blocks as a Node's text, one line each. */
export function textOf(blocks: readonly Block[]): string {
  return blocks.map(blockText).join("\n");
}

/** A line's text without its emphases. */
export const plainTextOf = (line: Line): string => line.map((span) => span.text).join("");

/** The words in a Block: runs of non-space characters, Markdown aside. */
export function countBlockWords(block: Block): number {
  return block.lines.reduce((sum, line) => sum + (plainTextOf(line).match(/\S+/g)?.length ?? 0), 0);
}

/** The words in a Node text. */
export function countWords(text: string): number {
  return blocksOf(text).reduce((sum, block) => sum + countBlockWords(block), 0);
}
