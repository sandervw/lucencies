// Drizzle tables for D1: Better Auth's, then Trees and their Nodes.

import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import type { TreeKind } from "../core/trees/index";
import { user } from "./auth-schema";

export * from "./auth-schema";

const TREE_KINDS = ["template", "story"] as const satisfies readonly TreeKind[];

/** One row per Tree; its Nodes live in `nodes`. */
export const trees = sqliteTable(
  "trees",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: TREE_KINDS }).notNull(),
    name: text("name").notNull(),
    formatVersion: integer("format_version").notNull(),
    wordLimit: integer("word_limit"),
    wordCount: integer("word_count").notNull().default(0),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("trees_owner_list_index").on(table.ownerId, table.kind, table.archived, table.updatedAt),
    check("trees_kind_known", sql`${table.kind} in ('template', 'story')`),
  ],
);

/** One row per Node; removing a parent removes its descendants. */
export const nodes = sqliteTable(
  "nodes",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnySQLiteColumn => nodes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    text: text("text").notNull().default(""),
    wordWeight: integer("word_weight").notNull().default(100),
    wordCount: integer("word_count").notNull().default(0),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("nodes_tree_place_index").on(table.treeId, table.parentId, table.position)],
);
