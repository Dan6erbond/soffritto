import { z } from "zod";
import { everyLanguage } from "./localized";

/** For a record with a localized name that lists sort by: `….extend(namedSchema.shape)`. */
export const namedSchema = z.object({
	/** Filled by a trigger, right after the record is saved. See `convex/lib/search.ts`. */
	sortName: everyLanguage(z.string()).optional(),
});
