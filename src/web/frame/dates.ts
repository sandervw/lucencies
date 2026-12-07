const dateFormat = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });

/** A date as a Writer reads it, like December 7, 2026. */
export const dateOf = (time: number | Date): string => dateFormat.format(time);
