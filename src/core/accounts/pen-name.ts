// The Pen name a Writer shows on what they publish or share.

import * as validation from "zod";

const PEN_NAME_LENGTH_CAP = 40;

const PEN_NAME_REFUSAL = `A Pen name has 1 to ${PEN_NAME_LENGTH_CAP} characters.`;

/** What a Writer reads when sharing before choosing a Pen name. */
export const PEN_NAME_NEEDED = "Choose a Pen name on your Account page first.";

/** What a Writer sends to set their Pen name; it arrives trimmed. */
export const penNameUpdateSchema = validation.strictObject({
  penName: validation.string().trim().min(1, PEN_NAME_REFUSAL).max(PEN_NAME_LENGTH_CAP, PEN_NAME_REFUSAL),
});

/** A Share link needs its Owner's Pen name. */
export function mayShare(penName: string | null): penName is string {
  return penName !== null;
}

/** Why a typed Pen name is refused; undefined when it passes. */
export function penNameProblem(penName: string): string | undefined {
  return penNameUpdateSchema.safeParse({ penName }).success ? undefined : PEN_NAME_REFUSAL;
}

/** A Writer's new Pen name. */
export type PenNameUpdate = Readonly<validation.infer<typeof penNameUpdateSchema>>;
