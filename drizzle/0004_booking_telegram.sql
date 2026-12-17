CREATE TABLE `telegram_booking_log` (
	`reference` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `telegram_connection` (
	`id` integer PRIMARY KEY NOT NULL,
	`chat_id` text,
	`token_hash` text,
	`pair_hash` text,
	`pair_token_hash` text,
	`pair_expires` integer,
	`username` text,
	`last_status` text,
	`last_sent` text
);
