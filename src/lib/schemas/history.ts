import { z } from "zod";
import { authorSchema } from "./common/authors";

export const versionEventSchema = z.enum([
	"created",
	"changed",
	"archived",
	/** Taken out of the archive. */
	"restored",
]);
export type VersionEvent = z.infer<typeof versionEventSchema>;

/** Tells the versions of one record apart, and puts them in order. */
export const versionIdSchema = z.number();

/** A version of any record, as the list of its history shows it. */
export const versionSchema = z.object({
	id: versionIdSchema,
	author: authorSchema,
	event: versionEventSchema,
	/** The names of the fields that differ from the version before. */
	changed: z.array(z.string()),
});
export type Version = z.infer<typeof versionSchema>;

/** A version next to the one before it. `shown` is the schema of the record's own page. */
export const comparedVersionSchema = <Shown extends z.ZodType>(shown: Shown) =>
	versionSchema.extend({
		/** Whether this is what the record says today. */
		isCurrent: z.boolean(),
		after: shown,
		/** Missing for the first version. */
		before: shown.optional(),
	});
