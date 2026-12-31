import { z } from "zod";
import { foodSourceSchema } from "./food-data";
import { listedJobSchema } from "./job";

/** Where the import of a source stands. Null if there was none. */
export const foodSourceStatusSchema = z.object({
	source: foodSourceSchema,
	latest: listedJobSchema.nullable(),
	/** Tells how many foods there are, also while the next import runs. */
	latestFinished: listedJobSchema.nullable(),
});
export type FoodSourceStatus = z.infer<typeof foodSourceStatusSchema>;
