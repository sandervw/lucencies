// Randomness: new IDs, and a repeatable source for hand-cut shapes.

/** A fresh random ID for a new Tree or Node. */
export const nextId = (): string => crypto.randomUUID();

const SEED_RANGE = 4294967296;

/** A source of numbers from 0 up to 1. */
export type Random = () => number;

/** A fresh seed for a new shape. */
export const freshSeed = (): number => Math.floor(Math.random() * SEED_RANGE);

/** The same numbers, in the same order, for the same seed. */
export function randomFrom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % SEED_RANGE;
    return state / SEED_RANGE;
  };
}
