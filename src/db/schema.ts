// Drizzle tables for D1: Better Auth's, Trees, Share links, achievements, webhook events.

import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import type { Category, Tier, WriterStats } from "../core/achievements/index";
import { DEFAULT_WORD_WEIGHT, type TreeKind } from "../core/trees/index";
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
    wordWeight: integer("word_weight").notNull().default(DEFAULT_WORD_WEIGHT),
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

/** One row per Writer: their counts and writing clock, as JSON. */
export const writerStats = sqliteTable("writer_stats", {
  writerId: text("writer_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  // Rises with every write; a write lands only on its version.
  version: integer("version").notNull(),
  stats: text("stats", { mode: "json" }).$type<WriterStats>().notNull(),
});

/** One row per Story that earned something; it goes with the Story. */
export const storyStats = sqliteTable("story_stats", {
  treeId: text("tree_id")
    .primaryKey()
    .references(() => trees.id, { onDelete: "cascade" }),
  typedWords: integer("typed_words").notNull().default(0),
  writingMilliseconds: integer("writing_milliseconds").notNull().default(0),
  likesReceived: integer("likes_received").notNull().default(0),
  publishes: integer("publishes").notNull().default(0),
});

/** One row per achievement a Writer holds; it goes with the Writer. */
export const earnedAchievements = sqliteTable(
  "earned_achievements",
  {
    writerId: text("writer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    earnedAt: integer("earned_at").notNull(),
    // Unset until a notice has shown it.
    noticedAt: integer("noticed_at"),
  },
  (table) => [primaryKey({ columns: [table.writerId, table.achievementId] })],
);

/** One row per hidden achievement; its rows are never in the repository. */
export const hiddenAchievements = sqliteTable("hidden_achievements", {
  id: text("id").primaryKey(),
  category: text("category").$type<Category>().notNull(),
  position: integer("position").notNull(),
  name: text("name").notNull(),
  earnedBy: text("earned_by").notNull(),
  tier: text("tier").$type<Tier>().notNull(),
  // The names of the counts whose sum must reach the threshold.
  counts: text("counts", { mode: "json" }).$type<string[]>().notNull(),
  threshold: integer("threshold").notNull(),
  shapePath: text("shape_path").notNull(),
  inkPath: text("ink_path").notNull(),
});

/** One row per Writer and Share link; a withdrawn like stays, inactive. */
export const likes = sqliteTable(
  "likes",
  {
    token: text("token")
      .notNull()
      .references(() => shareLinks.token, { onDelete: "cascade" }),
    writerId: text("writer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.token, table.writerId] })],
);

/** One row per reader and Story: how far, and how long. */
export const readingProgress = sqliteTable(
  "reading_progress",
  {
    readerId: text("reader_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    wordsReached: integer("words_reached").notNull().default(0),
    milliseconds: integer("milliseconds").notNull().default(0),
    lastBeatAt: integer("last_beat_at"),
    finished: integer("finished", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [primaryKey({ columns: [table.readerId, table.treeId] })],
);

/** One row per Leaf a Writer typed to exactly its Word limit. */
export const filledLeaves = sqliteTable(
  "filled_leaves",
  {
    writerId: text("writer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.writerId, table.nodeId] })],
);
