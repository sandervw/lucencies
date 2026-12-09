// New IDs for the Trees and Nodes the API makes.

import type { NextId } from "../core/trees/index";

/** A fresh random ID for a new Tree or Node. */
export const nextId: NextId = () => crypto.randomUUID();
