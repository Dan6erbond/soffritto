import { z } from "zod";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { foodSourceSchema } from "./food-data";

/** Work that takes longer than one function, so that people can follow it. */
export const jobKindSchema = z.enum(["addFoods", "importFoods"]);
export type JobKind = z.infer<typeof jobKindSchema>;

export const jobSchema = auditableSchema.extend({
	kind: jobKindSchema,
	/** Missing for a job of the whole instance, which only admins see. */
	workspaceId: idField("workspaces").optional(),
	/** Only for jobs that work through one source of foods. */
	source: foodSourceSchema.optional(),
	/** How many records it has worked through, and how many there are if that's known. */
	done: z.number(),
	total: z.number().optional(),
	/** For jobs that bring records up to date: how many were new or had changed. */
	changes: z.object({ added: z.number(), updated: z.number() }).optional(),
	/** Without either of these it's still running. */
	finishedAt: z.number().optional(),
	failedAt: z.number().optional(),
	/** When someone has seen that it failed, and hid it. */
	dismissedAt: z.number().optional(),
});

export const listedJobSchema = jobSchema
	.pick({
		kind: true,
		source: true,
		done: true,
		total: true,
		changes: true,
		finishedAt: true,
		failedAt: true,
		dismissedAt: true,
	})
	.extend({ _id: idField("jobs") });
export type ListedJob = z.infer<typeof listedJobSchema>;

export const listedImportJobSchema = z.object({
	type: z.literal("import"),
	_id: idField("chats"),
	title: z.string(),
	finishedAt: z.number().optional(),
	failedAt: z.number().optional(),
	recipeId: idField("recipes").optional(),
});
export type ListedImportJob = z.infer<typeof listedImportJobSchema>;

export const listedActivitySchema = z.discriminatedUnion("type", [
	listedJobSchema.extend({ type: z.literal("job") }),
	listedImportJobSchema,
]);
export type ListedActivity = z.infer<typeof listedActivitySchema>;
