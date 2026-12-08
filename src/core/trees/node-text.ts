// A Node's text as Markdown lines: lists, bold, and italics only.

/** A run of text and its marks. */
export type Span = Readonly<{ text: string; isBold: boolean; isItalic: boolean }>;

/** One line of text, or one list item. */
export type Line = readonly Span[];

/** What a block of lines shows as. */
export type BlockKind = "paragraph" | "bullets" | "numbers";

/** Lines of one kind in a row; numbers count up from start. */
export type Block = Readonly<{ kind: BlockKind; lines: readonly Line[]; start: number }>;

type Mark = "bold" | "italic";

type LineMatch = Readonly<{ kind: BlockKind; number: number; content: string }>;

const BULLET = /^[-*+] (.*)$/;
const NUMBERED = /^(\d{1,9})\. (.*)$/;
// A scene break like "* * *" stays text, never a list.
const RULE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
const ESCAPED_BULLET = /^\\([-+] )/;
const ESCAPED_NUMBER = /^(\d{1,9})\\\. /;
const SPACE = /\s/;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const PUNCTUATION = /[!-/:-@[-`{-~]/;
const ESCAPABLE = new Set(["\\", "*", "_"]);
const DELIMITERS: Readonly<Record<Mark, string>> = { bold: "**", italic: "*" };

function lineMatchOf(line: string): LineMatch {
  const bullet = RULE.test(line) ? null : BULLET.exec(line);
  if (bullet !== null) return { kind: "bullets", number: 1, content: bullet[1] ?? "" };
  const numbered = NUMBERED.exec(line);
  if (numbered !== null) return { kind: "numbers", number: Number(numbered[1]), content: numbered[2] ?? "" };
  return { kind: "paragraph", number: 1, content: line.replace(ESCAPED_BULLET, "$1").replace(ESCAPED_NUMBER, "$1. ") };
}

// A run of * or _ that may open or close marks.
type Run = {
  readonly char: string;
  readonly count: number;
  readonly canOpen: boolean;
  readonly canClose: boolean;
  readonly closes: Mark[];
  readonly opens: Opener[];
};
type Opener = { readonly mark: Mark; readonly run: Run; isMatched: boolean };
type Token = string | Run;

const isSpaceOrEdge = (char: string | undefined): boolean => char === undefined || SPACE.test(char);
const isLetterOrDigit = (char: string | undefined): boolean => char !== undefined && LETTER_OR_DIGIT.test(char);

function runAt(content: string, index: number): Run {
  const char = content[index] ?? "";
  let count = 1;
  while (content[index + count] === char) count += 1;
  const before = content[index - 1];
  const after = content[index + count];
  // An underscore inside a word stays text.
  const isUnderscore = char === "_";
  const canOpen = !isSpaceOrEdge(after) && !(isUnderscore && isLetterOrDigit(before));
  const canClose = !isSpaceOrEdge(before) && !(isUnderscore && isLetterOrDigit(after));
  return { char, count, canOpen, canClose, closes: [], opens: [] };
}

function tokensOf(content: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < content.length) {
    const char = content[index] ?? "";
    const next = content[index + 1];
    if (char === "\\" && next !== undefined && ESCAPABLE.has(next)) {
      tokens.push(next);
      index += 2;
    } else if (char === "*" || char === "_") {
      const run = runAt(content, index);
      tokens.push(run);
      index += run.count;
    } else {
      tokens.push(char);
      index += 1;
    }
  }
  return tokens;
}

const sizeOf = (mark: Mark): number => DELIMITERS[mark].length;

// Close what the run can, innermost first; returns the characters left.
function closeWith(run: Run, stack: Opener[]): number {
  let left = run.count;
  let top = stack.at(-1);
  while (run.canClose && top !== undefined && top.run.char === run.char && sizeOf(top.mark) <= left) {
    top.isMatched = true;
    run.closes.push(top.mark);
    left -= sizeOf(top.mark);
    stack.pop();
    top = stack.at(-1);
  }
  return left;
}

function openWith(run: Run, left: number, stack: Opener[]): void {
  let rest = left;
  while (run.canOpen && rest > 0) {
    const opener: Opener = { mark: rest >= 2 ? "bold" : "italic", run, isMatched: false };
    run.opens.push(opener);
    stack.push(opener);
    rest -= sizeOf(opener.mark);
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
    if (last !== undefined && last.isBold === isBold && last.isItalic === isItalic) {
      spans[spans.length - 1] = { ...last, text: last.text + text };
    } else if (text !== "") spans.push({ text, isBold, isItalic });
  };
  for (const token of tokens) {
    if (typeof token === "string") {
      add(token);
      continue;
    }
    token.closes.forEach((mark) => (depth[mark] -= 1));
    const opened = token.opens.filter((opener) => opener.isMatched);
    const used = [...token.closes, ...opened.map((opener) => opener.mark)].reduce((sum, mark) => sum + sizeOf(mark), 0);
    add(token.char.repeat(token.count - used));
    opened.forEach((opener) => (depth[opener.mark] += 1));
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

const isSpace = (char: string | undefined): boolean => char !== undefined && SPACE.test(char);

// A star between spaces, or an underscore inside a word, reads as text.
function isMarkChar(char: string, before: string | undefined, after: string | undefined): boolean {
  if (char === "*") return !(isSpace(before) && isSpace(after));
  if (char === "_") return !(isLetterOrDigit(before) && isLetterOrDigit(after));
  return false;
}

// Escape what would read as a mark; keep "3 * 4" and snake_case plain.
function escaped(core: string): string {
  return [...core]
    .map((char, index, chars) => {
      const after = chars[index + 1];
      const isBackslashMark = char === "\\" && (after === undefined || PUNCTUATION.test(after));
      return isBackslashMark || isMarkChar(char, chars[index - 1], after) ? `\\${char}` : char;
    })
    .join("");
}

const marksOf = (span: Span): Mark[] => [...(span.isBold ? ["bold" as const] : []), ...(span.isItalic ? ["italic" as const] : [])];

const opening = (marks: readonly Mark[]): string => marks.map((mark) => DELIMITERS[mark]).join("");

const closing = (marks: readonly Mark[]): string => opening([...marks].reverse());

const startsWith = (marks: readonly Mark[], start: readonly Mark[]): boolean =>
  start.every((mark, index) => marks[index] === mark);

type Change = Readonly<{ before: string; after: string; open: Mark[] }>;

// The delimiters around a space that move open marks to the wanted ones.
function changeTo(open: Mark[], wanted: readonly Mark[], textBefore: string): Change {
  const isNarrowing = startsWith(open, wanted);
  if (isNarrowing) return { before: closing(open.slice(wanted.length)), after: "", open: open.slice(0, wanted.length) };
  // An opener after a space can never close a mark.
  const added = wanted.filter((mark) => !open.includes(mark));
  const isSpaceBefore = isSpaceOrEdge(textBefore.at(-1));
  const isWidening = isSpaceBefore && open.every((mark) => wanted.includes(mark));
  if (isWidening) return { before: "", after: opening(added), open: [...open, ...added] };
  return { before: closing(open), after: opening(wanted), open: [...wanted] };
}

// Marks open and close against the text, never against spaces.
function lineText(line: Line): string {
  let open: Mark[] = [];
  let out = "";
  let heldSpace = "";
  for (const span of line) {
    const [, lead = "", core = "", trail = ""] = /^(\s*)(.*?)(\s*)$/s.exec(span.text) ?? [];
    if (core === "") {
      heldSpace += span.text;
      continue;
    }
    const space = heldSpace + lead;
    const change = changeTo(open, marksOf(span), out + space);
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
  if (/^[-+*] /.test(text)) return `\\${text}`;
  return text.replace(/^(\d{1,9})\. /, "$1\\. ");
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

/** A line's text without its marks. */
export const plainTextOf = (line: Line): string => line.map((span) => span.text).join("");
