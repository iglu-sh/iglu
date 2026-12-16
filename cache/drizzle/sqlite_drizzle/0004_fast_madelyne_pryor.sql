PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_agents` (
	`id` text NOT NULL,
	`tenants_id` text NOT NULL,
	`last_key_used` text NOT NULL,
	`last_seen` integer DEFAULT (unixepoch()) NOT NULL,
	`version` text NOT NULL,
	`os` text NOT NULL,
	`is_online` integer NOT NULL,
	`name` text NOT NULL,
	PRIMARY KEY(`tenants_id`, `name`),
	FOREIGN KEY (`tenants_id`) REFERENCES `tenants`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`last_key_used`) REFERENCES `deployment_keys`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_agents`("id", "tenants_id", "last_key_used", "last_seen", "version", "os", "is_online", "name") SELECT "id", "tenants_id", "last_key_used", "last_seen", "version", "os", "is_online", "name" FROM `agents`;--> statement-breakpoint
DROP TABLE `agents`;--> statement-breakpoint
ALTER TABLE `__new_agents` RENAME TO `agents`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `agents_id_unique` ON `agents` (`id`);--> statement-breakpoint
CREATE TABLE `__new_deployment_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`tenants_id` text NOT NULL,
	`type` text NOT NULL,
	`hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`name` text NOT NULL,
	`managed_by` text DEFAULT 'other' NOT NULL,
	FOREIGN KEY (`tenants_id`) REFERENCES `tenants`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_deployment_keys`("id", "tenants_id", "type", "hash", "expires_at", "created_at", "name", "managed_by") SELECT "id", "tenants_id", "type", "hash", "expires_at", "created_at", "name", "managed_by" FROM `deployment_keys`;--> statement-breakpoint
DROP TABLE `deployment_keys`;--> statement-breakpoint
ALTER TABLE `__new_deployment_keys` RENAME TO `deployment_keys`;--> statement-breakpoint
CREATE UNIQUE INDEX `deployment_keys_hash_unique` ON `deployment_keys` (`hash`);