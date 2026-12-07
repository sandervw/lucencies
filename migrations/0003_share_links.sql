CREATE TABLE `published_nodes` (
	`token` text NOT NULL,
	`part` integer NOT NULL,
	`position` integer NOT NULL,
	`level` integer NOT NULL,
	`name` text NOT NULL,
	`text` text DEFAULT '' NOT NULL,
	`word_count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`token`, `part`, `position`),
	FOREIGN KEY (`token`) REFERENCES `share_links`(`token`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `share_links` (
	`token` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`published_at` integer,
	`show_headings` integer DEFAULT true NOT NULL,
	`name` text,
	`text_bytes` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `share_links_tree_id_unique` ON `share_links` (`tree_id`);--> statement-breakpoint
CREATE INDEX `share_links_owner_index` ON `share_links` (`owner_id`);--> statement-breakpoint
ALTER TABLE `user` ADD `pen_name` text;