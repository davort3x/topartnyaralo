CREATE TABLE `bookings` (
	`reference` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`arrival` text NOT NULL,
	`departure` text NOT NULL,
	`guests` integer NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`nights` integer NOT NULL,
	`total` integer NOT NULL,
	`state` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `inventory` (
	`mode` text NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`reference` text NOT NULL,
	PRIMARY KEY(`mode`, `day`)
);
--> statement-breakpoint
CREATE TABLE `property_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`weekday` integer NOT NULL,
	`weekend` integer NOT NULL,
	`cleaning` integer NOT NULL,
	`minimum` integer NOT NULL,
	`city_tax` integer DEFAULT 0 NOT NULL,
	`live_enabled` integer DEFAULT 0 NOT NULL,
	`terms_hu` text DEFAULT '' NOT NULL,
	`terms_en` text DEFAULT '' NOT NULL,
	`privacy_hu` text DEFAULT '' NOT NULL,
	`privacy_en` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rate_overrides` (
	`mode` text NOT NULL,
	`day` text NOT NULL,
	`price` integer NOT NULL,
	PRIMARY KEY(`mode`, `day`)
);
