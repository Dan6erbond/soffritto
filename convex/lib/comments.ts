import type { PaginationOptions } from "convex/server";
import type { z } from "zod";
import { can } from "#/lib/permissions";
import type {
	NewComment,
	ShownComment,
	updateCommentSchema,
} from "#/lib/schemas/comment";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AuthedMutationCtx } from "./context";
import { answerCount, type Counter, starCount } from "./counts";
import { fail } from "./errors";
import { getUser } from "./users";

type Recipe = Pick<Doc<"recipes">, "_id" | "workspaceId">;

const DELETE_BATCH = 100;

/** A comment of this recipe. */
export async function requireComment(
	ctx: Pick<QueryCtx, "db">,
	recipe: Recipe,
	id: Id<"comments">,
) {
	const comment = await ctx.db.get("comments", id);
	return comment?.recipeId === recipe._id ? comment : fail("comment_not_found");
}

async function showComment(
	ctx: QueryCtx,
	comment: Doc<"comments">,
): Promise<ShownComment> {
	const { _id, _creationTime, parentId, part, text, stars, idea } = comment;
	return {
		_id,
		parentId,
		part,
		text,
		stars,
		idea,
		author: { by: await getUser(ctx, comment.createdBy), at: _creationTime },
		isEdited: comment.updatedAt > _creationTime + 1000,
		// Only a comment can have answers, not an answer.
		answerCount: parentId
			? 0
			: await answerCount.count(ctx, { namespace: _id }),
	};
}

/** The comments of a recipe, newest first, or the answers to one, oldest first. */
export async function listComments(
	ctx: QueryCtx,
	recipe: Recipe,
	parentId: Id<"comments"> | undefined,
	paginationOpts: PaginationOptions,
) {
	const { page, isDone, continueCursor } = await ctx.db
		.query("comments")
		.withIndex("by_recipeId_and_parentId", (q) =>
			q.eq("recipeId", recipe._id).eq("parentId", parentId),
		)
		.order(parentId ? "asc" : "desc")
		.paginate(paginationOpts);
	return {
		isDone,
		continueCursor,
		page: await Promise.all(page.map((it) => showComment(ctx, it))),
	};
}

export async function getRating(ctx: Counter, { _id: namespace }: Recipe) {
	const bounds = { lower: { key: true, inclusive: true } } as const;
	const [count, sum] = await Promise.all([
		starCount.count(ctx, { namespace, bounds }),
		starCount.sum(ctx, { namespace, bounds }),
	]);
	return { count, average: count > 0 ? sum / count : undefined };
}

const isEmpty = ({ text, stars }: Pick<NewComment, "text" | "stars">) =>
	stars === undefined && richTextToPlain(text) === "";

export async function createComment(
	ctx: AuthedMutationCtx,
	recipe: Recipe,
	values: NewComment,
) {
	if (isEmpty(values)) fail("comment_empty");
	if (values.parentId) {
		const parent = await requireComment(ctx, recipe, values.parentId);
		const { stars, part, idea } = values;
		if (parent.parentId || stars !== undefined || part || idea) {
			fail("comment_answer_invalid");
		}
	}
	return ctx.db.insert("comments", {
		...values,
		workspaceId: recipe.workspaceId,
		recipeId: recipe._id,
	});
}

export async function updateComment(
	ctx: AuthedMutationCtx,
	comment: Doc<"comments">,
	values: z.output<typeof updateCommentSchema>,
) {
	if (comment.createdBy !== ctx.user.id) fail("not_allowed");
	if (comment.parentId && values.stars !== undefined) {
		fail("comment_answer_invalid");
	}
	if (isEmpty({ ...comment, ...values })) fail("comment_empty");
	await ctx.db.patch("comments", comment._id, values);
}

/** Every member may do this, because an idea belongs to the recipe. */
export async function markIdea(
	ctx: AuthedMutationCtx,
	comment: Doc<"comments">,
	idea: Doc<"comments">["idea"],
) {
	if (comment.parentId) fail("comment_answer_invalid");
	await ctx.db.patch("comments", comment._id, { idea });
}

export async function removeComment(
	ctx: AuthedMutationCtx,
	{ role }: Pick<MemberWorkspace, "role">,
	comment: Doc<"comments">,
) {
	const isOwn = comment.createdBy === ctx.user.id;
	if (!isOwn && !can(role, "comments.moderate")) fail("not_allowed");
	await ctx.db.delete("comments", comment._id);
	if (comment.parentId) return;
	const { _id: parentId, recipeId } = comment;
	await ctx.scheduler.runAfter(0, internal.comments.removeAnswers, {
		recipeId,
		parentId,
	});
}

/** Deletes the answers to a comment that is gone, in batches. */
export async function removeAnswers(
	ctx: MutationCtx,
	answers: { recipeId: Id<"recipes">; parentId: Id<"comments"> },
) {
	const found = await ctx.db
		.query("comments")
		.withIndex("by_recipeId_and_parentId", (q) =>
			q.eq("recipeId", answers.recipeId).eq("parentId", answers.parentId),
		)
		.take(DELETE_BATCH);
	for (const { _id } of found) await ctx.db.delete("comments", _id);
	if (found.length === DELETE_BATCH) {
		await ctx.scheduler.runAfter(0, internal.comments.removeAnswers, answers);
	}
}
