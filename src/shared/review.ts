import { z } from "zod";

/** Review rules from ASSUMPTIONS C31. */
export const reviewSchema = z.object({
  rating: z.coerce.number("Choose a rating").int().min(1, "Choose a rating").max(5),
  text: z.string().trim().min(1, "Write a short review").max(500),
});

export type ReviewInput = z.infer<typeof reviewSchema>;

/** A review as other clients see it: first name only (ASSUMPTIONS C32). */
export type PublicReview = ReviewInput & { reviewerName: string; createdAt: string };
