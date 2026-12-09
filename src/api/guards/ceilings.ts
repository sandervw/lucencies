// The ceilings guarding a Writer's writes, and their refusals.

import {
  STORAGE_CEILING_BYTES,
  STORAGE_REFUSAL,
  allowanceRefusalFor,
  mayAddTree,
  treeCapRefusalFor,
  wordCeilingFor,
  type Plan,
} from "../../core/accounts/index";
import { TREE_KIND_NAMES, type Tree, type TreeKind } from "../../core/trees/index";
import { apiError, type ApiErrorBody } from "../api-error";
import { publishStory, type Publishing } from "../stores/share-links";
import { countTrees, insertTree } from "../stores/trees";
import { planAndWordTotalOf, type PassedCeiling } from "../stores/write-guard";

/** The refusal for a passed ceiling, or undefined when the write stored. */
export function ceilingRefusal(plan: Plan, passed: PassedCeiling | undefined): ApiErrorBody | undefined {
  switch (passed) {
    case undefined:
      return undefined;
    case "words":
      return apiError("word_allowance", allowanceRefusalFor(plan));
    case "storage":
      return apiError("storage_ceiling", STORAGE_REFUSAL);
  }
}

/** The Plan for a refusal, and the ceilings guarding every write. */
export async function ceilingsOf(ownerId: string, database: D1Database) {
  const { plan, wordTotal } = await planAndWordTotalOf(ownerId, database);
  return { plan, ceilings: { wordCeiling: wordCeilingFor(plan, wordTotal), storageCeiling: STORAGE_CEILING_BYTES } };
}

/** A refusal when the Owner may add no Tree of this kind. */
export async function treeCapRefusal(ownerId: string, database: D1Database, kind: TreeKind): Promise<ApiErrorBody | undefined> {
  const isUnderCap = mayAddTree(await countTrees(ownerId, database, kind));
  return isUnderCap ? undefined : apiError("tree_cap", treeCapRefusalFor(TREE_KIND_NAMES[kind].many));
}

/** Store a new Tree; a refusal when it would pass a ceiling. */
export async function storeNewTree(ownerId: string, database: D1Database, tree: Tree): Promise<ApiErrorBody | undefined> {
  const { plan, ceilings } = await ceilingsOf(ownerId, database);
  return ceilingRefusal(plan, await insertTree(ownerId, database, { tree, ceilings, now: Date.now() }));
}

/** Publish a Story; a refusal when it would pass a ceiling. */
export async function storePublished(
  ownerId: string,
  database: D1Database,
  publishing: Omit<Publishing, "ceilings">,
): Promise<ApiErrorBody | undefined> {
  const { plan, ceilings } = await ceilingsOf(ownerId, database);
  return ceilingRefusal(plan, await publishStory(ownerId, database, { ...publishing, ceilings }));
}
