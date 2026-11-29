// A Template as a JSON file: the current writer, and every reader.

import * as validation from "zod";

import { NODE_CAP_REFUSAL, refuse, type Applied, type NextId, type Refusal } from "../refusals";
import { CURRENT_FORMAT_VERSION, NODE_CAP, countNodes, treeAround, type Node, type Tree } from "../tree";
import { countWords } from "../words";
import { templateFileVersion1, type FileNode } from "./version-1";

const versionSchema = validation.looseObject({ formatVersion: validation.number() });

/** A Template as a Template file, in the current Format version. */
export function templateFileOf(template: Tree): string {
  const fileNodeOf = (node: Node): FileNode => ({
    name: node.name,
    text: node.text,
    wordWeight: node.wordWeight,
    children: node.children.map(fileNodeOf),
  });
  return `${JSON.stringify({ formatVersion: CURRENT_FORMAT_VERSION, root: fileNodeOf(template.root) }, null, 2)}\n`;
}

type FileRoot = Readonly<{ ok: true; root: FileNode }> | Refusal;

function parseFileText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return undefined;
  }
}

// The file's Root, or the Refusal saying what is wrong.
function readRoot(text: string): FileRoot {
  const raw = parseFileText(text);
  if (raw === undefined) {
    return refuse("This file is not JSON, so it is not a Template file.");
  }
  const versioned = versionSchema.safeParse(raw);
  if (!versioned.success) {
    return refuse("This file names no format version, so it is not a Template file.");
  }
  if (versioned.data.formatVersion !== 1) {
    return refuse(`This Template file has format version ${versioned.data.formatVersion}; Lucencies reads version 1.`);
  }
  const parsed = templateFileVersion1.safeParse(raw);
  if (!parsed.success) {
    const problems = parsed.error.issues.slice(0, 3).map((issue) => `${issue.message} (at ${issue.path.join(".")})`);
    return refuse(problems.join(" "));
  }
  return { ok: true, root: parsed.data.root };
}

/** Read a Template file of any Format version into a new Template. */
export function readTemplateFile(text: string, nextId: NextId): Applied | Refusal {
  const file = readRoot(text);
  if (!file.ok) {
    return file;
  }
  const nodeFrom = (fileNode: FileNode): Node => ({
    id: nextId(),
    name: fileNode.name,
    text: fileNode.text,
    wordWeight: fileNode.wordWeight,
    wordCount: countWords(fileNode.text),
    done: false,
    children: fileNode.children.map(nodeFrom),
  });
  const root = nodeFrom(file.root);
  if (countNodes(root) > NODE_CAP) {
    return refuse(NODE_CAP_REFUSAL);
  }
  return { ok: true, tree: treeAround(nextId(), "template", root) };
}
