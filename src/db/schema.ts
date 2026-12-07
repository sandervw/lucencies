// Drizzle tables for D1: Better Auth's, Trees, Nodes, Share links, webhook events.

import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import type { TreeKind } from "../core/trees/index";
import { user } from "./auth-schema";

export * from "./auth-schema";

/** One row per Tree; its Nodes live in `nodes`. */
export const trees = sqliteTable(
  "trees",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<TreeKind>().notNull(),
    name: text("name").notNull(),
    formatVersion: integer("format_version").notNull(),
    wordLimit: integer("word_limit"),
    wordCount: integer("word_count").notNull().default(0),
    textBytes: integer("text_bytes").notNull().default(0),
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

/** One row per Share link; a Tree has at most one. */
export const shareLinks = sqliteTable(
  "share_links",
  {
    token: text("token").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .unique()
      .references(() => trees.id, { onDelete: "cascade" }),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    // These four describe a published Story; a Template leaves them unset.
    publishedAt: integer("published_at"),
    showHeadings: integer("show_headings", { mode: "boolean" }).notNull().default(true),
    name: text("name"),
    textBytes: integer("text_bytes").notNull().default(0),
  },
  (table) => [index("share_links_owner_index").on(table.ownerId)],
);

/** One row per Node of a published Story, in reading order. */
export const publishedNodes = sqliteTable(
  "published_nodes",
  {
    token: text("token")
      .notNull()
      .references(() => shareLinks.token, { onDelete: "cascade" }),
    part: integer("part").notNull(),
    position: integer("position").notNull(),
    level: integer("level").notNull(),
    name: text("name").notNull(),
    text: text("text").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.token, table.part, table.position] })],
);

/** One row per handled Stripe event, so a redelivery is skipped. */
export const processedWebhookEvents = sqliteTable("processed_webhook_events", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: integer("received_at").notNull(),
});
