CREATE TABLE `booking_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`event` text NOT NULL,
	`audience` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`first_attempt` text,
	`updated` text NOT NULL,
	`provider_id` text,
	`error` text,
	`payload` text
);
--> statement-breakpoint
ALTER TABLE `bookings` ADD `language` text DEFAULT 'hu' NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD `source` text DEFAULT 'website' NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD `request_key` text;--> statement-breakpoint
ALTER TABLE `bookings` ADD `quote_json` text;--> statement-breakpoint
ALTER TABLE `bookings` ADD `policy_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_request_key_unique` ON `bookings` (`request_key`);--> statement-breakpoint
ALTER TABLE `property_settings` ADD `booking_flow` text DEFAULT 'instant' NOT NULL;