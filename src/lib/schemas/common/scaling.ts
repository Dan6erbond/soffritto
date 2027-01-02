import { z } from "zod";

/** How much more of a food goes into more portions. */
export const scalingSchema = z.enum(["normal", "gentle", "very_gentle"]);
export type Scaling = z.infer<typeof scalingSchema>;

/** What a food says about other numbers of portions. */
export const scalingFieldsSchema = z.object({
	/** Missing for what the category suggests. */
	scaling: scalingSchema
		.optional()
		.describe("How much the amount grows for more portions"),
	/** For eggs and bay leaves, which nobody halves. */
	isWholeOnly: z
		.boolean()
		.optional()
		.describe("Whether only whole pieces are useful"),
});
