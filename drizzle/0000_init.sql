CREATE TABLE `blocked_dates` (
	`photographer_id` integer NOT NULL,
	`date` text NOT NULL,
	PRIMARY KEY(`photographer_id`, `date`),
	FOREIGN KEY (`photographer_id`) REFERENCES `photographer_profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`share_token` text NOT NULL,
	`client_id` integer NOT NULL,
	`photographer_id` integer NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`location` text NOT NULL,
	`note` text NOT NULL,
	`client_phone` text NOT NULL,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`accepted_at` integer,
	`cancelled_at` integer,
	`cancelled_by` text,
	`total_cents` integer NOT NULL,
	`deposit_cents` integer NOT NULL,
	`reminder_sent_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`photographer_id`) REFERENCES `photographer_profiles`(`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bookings_status_check" CHECK(status in ('confirmed', 'declined', 'cancelled')),
	CONSTRAINT "bookings_time_check" CHECK(ends_at > starts_at),
	CONSTRAINT "bookings_amount_check" CHECK(deposit_cents >= 0 and deposit_cents <= total_cents)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_share_token_unique` ON `bookings` (`share_token`);--> statement-breakpoint
CREATE INDEX `bookings_photographer_start_idx` ON `bookings` (`photographer_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `bookings_client_start_idx` ON `bookings` (`client_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY NOT NULL,
	`booking_id` integer NOT NULL,
	`channel` text NOT NULL,
	`recipient` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "notifications_channel_check" CHECK(channel in ('email', 'sms'))
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY NOT NULL,
	`booking_id` integer NOT NULL,
	`type` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`provider_ref` text NOT NULL,
	`card_last4` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "payments_type_check" CHECK(type in ('deposit', 'refund')),
	CONSTRAINT "payments_amount_check" CHECK(amount_cents > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payments_booking_type_unique` ON `payments` (`booking_id`,`type`);--> statement-breakpoint
CREATE TABLE `photographer_profiles` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`bio` text NOT NULL,
	`city` text NOT NULL,
	`hourly_rate_cents` integer NOT NULL,
	`timezone` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "profiles_rate_check" CHECK(hourly_rate_cents > 0)
);
--> statement-breakpoint
CREATE TABLE `session_lengths` (
	`photographer_id` integer NOT NULL,
	`minutes` integer NOT NULL,
	PRIMARY KEY(`photographer_id`, `minutes`),
	FOREIGN KEY (`photographer_id`) REFERENCES `photographer_profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "session_lengths_minutes_check" CHECK(minutes > 0)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "users_role_check" CHECK(role in ('client', 'photographer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `weekly_availability` (
	`photographer_id` integer NOT NULL,
	`weekday` integer NOT NULL,
	`start_minute` integer NOT NULL,
	`end_minute` integer NOT NULL,
	PRIMARY KEY(`photographer_id`, `weekday`),
	FOREIGN KEY (`photographer_id`) REFERENCES `photographer_profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "availability_weekday_check" CHECK(weekday between 1 and 7),
	CONSTRAINT "availability_window_check" CHECK(start_minute >= 0 and end_minute <= 1440 and start_minute < end_minute)
);
