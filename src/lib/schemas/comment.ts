import { z } from "zod";
import { auditableSchema } from "./common/auditable";
import { authorSchema } from "./common/authors";
import { idField } from "./common/id";
import { updateSchemaOf } from "./common/update";
import { richTextSchema } from "./rich-text";

export const starsSchema = z.number().int().min(1).max(5);

/** The part of a recipe that a comment is about. Neither id ever changes. */
export const recipePartSchema = z.union([
	z.strictObject({ stepId: z.string().min(1) }),
	z.strictObject({ lineId: z.string().min(1) }),
]);

export const ideaStateSchema = z.enum(["open", "done"]);

export const commentSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	recipeId: idField("recipes"),
	/** Missing for a comment that isn't an answer. */
	parentId: idField("comments").optional(),
	part: recipePartSchema.optional(),
	/** In the language that someone wrote it in. */
	text: richTextSchema.optional(),
	stars: starsSchema.optional(),
	/** Something to try the next time. Missing for every other comment. */
	idea: ideaStateSchema.optional(),
});

/** What people enter. Convex refuses a comment that has neither text nor stars. */
export const createCommentSchema = commentSchema.pick({
	parentId: true,
	part: true,
	text: true,
	stars: true,
	idea: true,
});
export type NewComment = z.infer<typeof createCommentSchema>;

export const updateCommentSchema = updateSchemaOf(
	createCommentSchema.pick({ text: true, stars: true }),
);

export const shownCommentSchema = createCommentSchema.extend({
	_id: idField("comments"),
	author: authorSchema,
	isEdited: z.boolean(),
	answerCount: z.number(),
});
export type ShownComment = z.infer<typeof shownCommentSchema>;

export const ratingSchema = z.object({
	/** Missing until someone gives stars. */
	average: z.number().optional(),
	count: z.number(),
});
