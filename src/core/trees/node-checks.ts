// The checks a Node's name, text, and Word weight must pass.

import * as validation from "zod";

import { NAME_REFUSAL, WORD_WEIGHT_REFUSAL, refuse, type Refusal } from "./refusals";
import { NAME_LENGTH_CAP, WORD_WEIGHT_CAP, WORD_WEIGHT_MINIMUM } from "./tree";

/** True when the text takes more bytes than the cap. */
export const passesByteCap = (text: string, byteCap: number): boolean => new TextEncoder().encode(text).length > byteCap;

/** A Node's name: trimmed, 1 to 120 characters. */
export const nameSchema = validation.string().trim().min(1, NAME_REFUSAL).max(NAME_LENGTH_CAP, NAME_REFUSAL);

/** A Word weight: a whole number from the minimum to the cap. */
export const wordWeightSchema = validation
  .number(WORD_WEIGHT_REFUSAL)
  .int(WORD_WEIGHT_REFUSAL)
  .min(WORD_WEIGHT_MINIMUM, WORD_WEIGHT_REFUSAL)
  .max(WORD_WEIGHT_CAP, WORD_WEIGHT_REFUSAL);

/** A trimmed name, or the Refusal for an empty or long one. */
export function checkedName(name: string): string | Refusal {
  const parsed = nameSchema.safeParse(name);
  return parsed.success ? parsed.data : refuse(NAME_REFUSAL);
}
