// Account deletion: the phrase a Writer types to confirm.

import * as validation from "zod";

/** The phrase a Writer types to confirm account deletion. */
export const DELETION_CONFIRMATION_PHRASE = "delete my account";

/** The body of a deletion request: the typed phrase. */
export const deletionSchema = validation.object({ confirmation: validation.string() });

/** True when the typed phrase matches, ignoring outer spaces. */
export function confirmsDeletion(typedPhrase: string): boolean {
  return typedPhrase.trim() === DELETION_CONFIRMATION_PHRASE;
}
