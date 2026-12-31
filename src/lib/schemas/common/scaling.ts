import { z } from "zod";

/** How much more of a food goes into more portions. */
export const scalingSchema = z.enum(["normal", "gentle", "very_gentle"]);
export type Scaling = z.infer<typeof scalingSchema>;

/** What a food says about other numbers of portions. */
export const scalingFieldsSchema = z.object({
	/** Missing for what the category suggests. */
	scaling: scalingSchema.optional(),
	/** For eggs and bay leaves, which nobody halves. */
	isWholeOnly: z.boolean().optional(),
});
