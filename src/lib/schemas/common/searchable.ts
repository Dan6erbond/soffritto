import { z } from "zod";
import { auditSchema } from "./audit";

/** The base of a record that people can search, instead of `auditSchema`. */
export const searchableSchema = auditSchema.extend({
	/** Filled by a trigger, right after the record is saved. See `convex/lib/search.ts`. */
	searchText: z.string().optional(),
});
