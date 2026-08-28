CREATE TABLE `collaboration_members` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`email` text NOT NULL,
	`display_name` text DEFAULT '' NOT NULL,
	`role` text DEFAULT 'viewer' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_by_user_id` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `collaboration_members_user_id_unique` ON `collaboration_members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `collaboration_members_email_unique` ON `collaboration_members` (`email`);--> statement-breakpoint
CREATE TABLE `project_access` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`project_key` text NOT NULL,
	`access_level` text DEFAULT 'viewer' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_project_access_member_project` ON `project_access` (`member_id`,`project_key`);--> statement-breakpoint
CREATE INDEX `idx_project_access_project` ON `project_access` (`project_key`,`access_level`);--> statement-breakpoint
CREATE TABLE `records` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT '待处理' NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`project_key` text DEFAULT 'business-operations' NOT NULL,
	`owner_user_id` text DEFAULT '' NOT NULL,
	`visibility` text DEFAULT 'project' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_records_entity_updated_at` ON `records` (`entity_id`,`updated_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_records_entity_status` ON `records` (`entity_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_records_project_updated_at` ON `records` (`project_key`,`updated_at`);--> statement-breakpoint
CREATE INDEX `idx_records_owner_updated_at` ON `records` (`owner_user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `uploaded_files` (
	`key` text PRIMARY KEY NOT NULL,
	`project_key` text NOT NULL,
	`owner_user_id` text NOT NULL,
	`visibility` text DEFAULT 'project' NOT NULL,
	`name` text NOT NULL,
	`size` integer NOT NULL,
	`type` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_uploaded_files_project_created` ON `uploaded_files` (`project_key`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_uploaded_files_owner_created` ON `uploaded_files` (`owner_user_id`,`created_at`);