CREATE TABLE `records` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT '待处理' NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_records_entity_updated_at` ON `records` (`entity_id`,`updated_at`,`id`);
--> statement-breakpoint
CREATE INDEX `idx_records_entity_status` ON `records` (`entity_id`,`status`);
