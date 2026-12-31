import { z } from "zod";
import { auditableSchema } from "./auditable";

/** The base of a record that people can search, instead of `auditableSchema`. */
export const searchableSchema = auditableSchema.extend({
	/** Filled by a trigger, right after the record is saved. See `convex/lib/search.ts`. */
	searchText: z.string().optional(),
});
