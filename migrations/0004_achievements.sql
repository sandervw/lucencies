CREATE TABLE `earned_achievements` (
	`writer_id` text NOT NULL,
	`achievement_id` text NOT NULL,
	`earned_at` integer NOT NULL,
	`noticed_at` integer,
	PRIMARY KEY(`writer_id`, `achievement_id`),
	FOREIGN KEY (`writer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `filled_leaves` (
	`writer_id` text NOT NULL,
	`node_id` text NOT NULL,
	PRIMARY KEY(`writer_id`, `node_id`),
	FOREIGN KEY (`writer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `hidden_achievements` (
	`id` text PRIMARY KEY NOT NULL,
	`category` text NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`earned_by` text NOT NULL,
	`tier` text NOT NULL,
	`counts` text NOT NULL,
	`threshold` integer NOT NULL,
	`shape_path` text NOT NULL,
	`ink_path` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `likes` (
	`token` text NOT NULL,
	`writer_id` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`token`, `writer_id`),
	FOREIGN KEY (`token`) REFERENCES `share_links`(`token`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`writer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reading_progress` (
	`reader_id` text NOT NULL,
	`tree_id` text NOT NULL,
	`words_reached` integer DEFAULT 0 NOT NULL,
	`milliseconds` integer DEFAULT 0 NOT NULL,
	`last_beat_at` integer,
	`finished` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`reader_id`, `tree_id`),
	FOREIGN KEY (`reader_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `story_stats` (
	`tree_id` text PRIMARY KEY NOT NULL,
	`typed_words` integer DEFAULT 0 NOT NULL,
	`writing_milliseconds` integer DEFAULT 0 NOT NULL,
	`likes_received` integer DEFAULT 0 NOT NULL,
	`publishes` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `writer_stats` (
	`writer_id` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`stats` text NOT NULL,
	FOREIGN KEY (`writer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
