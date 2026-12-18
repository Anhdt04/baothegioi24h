CREATE TABLE `sections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`lang` text DEFAULT 'en' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sections_slug_unique` ON `sections` (`slug`);--> statement-breakpoint
ALTER TABLE `stories` ADD `section_id` integer REFERENCES sections(id) ON UPDATE no action ON DELETE set null;--> statement-breakpoint
CREATE INDEX `stories_section_idx` ON `stories` (`section_id`,`status`,`published_at`);