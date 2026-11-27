CREATE TABLE `reviews` (
	`booking_id` integer PRIMARY KEY NOT NULL,
	`rating` integer NOT NULL,
	`text` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "reviews_rating_check" CHECK(rating between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE `photographer_profiles` ADD `calendar_token` text;--> statement-breakpoint
CREATE UNIQUE INDEX `photographer_profiles_calendar_token_unique` ON `photographer_profiles` (`calendar_token`);