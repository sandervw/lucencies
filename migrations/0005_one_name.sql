UPDATE `user` SET `name` = coalesce(`pen_name`, '');--> statement-breakpoint
ALTER TABLE `user` DROP COLUMN `pen_name`;
