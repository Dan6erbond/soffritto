import { z } from "zod";
import { pageOf, paginationOptsSchema } from "#/lib/lists/query";
import {
	createCommentSchema,
	ideaStateSchema,
	ratingSchema,
	shownCommentSchema,
	updateCommentSchema,
} from "#/lib/schemas/comment";
import { idField } from "#/lib/schemas/common/id";
import {
	createComment,
	getRating,
	listComments,
	markIdea,
	removeAnswers as removeAnswersOf,
	removeComment,
	requireComment,
	updateComment,
} from "./lib/comments";
import { internalMutation, recipeMutation, recipeQuery } from "./lib/functions";

const id = idField("comments");

/** The comments of a recipe, or with a `parentId` the answers to one of them. */
export const list = recipeQuery({
	args: { parentId: id.optional(), paginationOpts: paginationOptsSchema },
	returns: pageOf(shownCommentSchema),
	handler: (ctx, { parentId, paginationOpts }) =>
		listComments(ctx, ctx.recipe, parentId, paginationOpts),
});

export const rating = recipeQuery({
	args: {},
	returns: ratingSchema,
	handler: (ctx) => getRating(ctx, ctx.recipe),
});

export const create = recipeMutation({
	args: createCommentSchema,
	returns: id,
	handler: (ctx, values) => createComment(ctx, ctx.recipe, values),
});

export const update = recipeMutation({
	args: updateCommentSchema.extend({ id }),
	returns: z.null(),
	handler: async (ctx, { id, ...values }) => {
		await updateComment(ctx, await requireComment(ctx, ctx.recipe, id), values);
		return null;
	},
});

export const setIdea = recipeMutation({
	args: { id, idea: ideaStateSchema.nullable() },
	returns: z.null(),
	handler: async (ctx, { id, idea }) => {
		const comment = await requireComment(ctx, ctx.recipe, id);
		await markIdea(ctx, comment, idea ?? undefined);
		return null;
	},
});

export const remove = recipeMutation({
	args: { id },
	returns: z.null(),
	handler: async (ctx, { id }) => {
		const comment = await requireComment(ctx, ctx.recipe, id);
		await removeComment(ctx, ctx.member, comment);
		return null;
	},
});

export const removeAnswers = internalMutation({
	args: { recipeId: idField("recipes"), parentId: id },
	returns: z.null(),
	handler: async (ctx, answers) => {
		await removeAnswersOf(ctx, answers);
		return null;
	},
});
