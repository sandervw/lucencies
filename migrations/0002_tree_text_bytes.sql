ALTER TABLE `trees` ADD `text_bytes` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE `trees` SET `text_bytes` = (SELECT coalesce(sum(length(cast(`nodes`.`text` AS blob))), 0) FROM `nodes` WHERE `nodes`.`tree_id` = `trees`.`id`);
