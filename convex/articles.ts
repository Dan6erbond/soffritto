import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import { updateArticleSchema } from "#/lib/schemas/grocery";
import {
	archiveArticle,
	requireArticle,
	restoreArticle,
	updateArticle,
} from "./lib/articles";
import { workspaceMutation } from "./lib/functions";

const articleId = idField("articles");

export const update = workspaceMutation({
	args: updateArticleSchema.extend({ articleId }),
	returns: z.null(),
	handler: async (ctx, { articleId, ...changes }) => {
		const article = await requireArticle(ctx, ctx.workspace, articleId);
		await updateArticle(ctx, ctx.workspace, article, changes);
		return null;
	},
});

export const archive = workspaceMutation({
	args: { articleId },
	returns: z.null(),
	handler: async (ctx, { articleId }) => {
		await archiveArticle(
			ctx,
			await requireArticle(ctx, ctx.workspace, articleId),
		);
		return null;
	},
});

export const restore = workspaceMutation({
	args: { articleId },
	returns: z.null(),
	handler: async (ctx, { articleId }) => {
		await restoreArticle(
			ctx,
			await requireArticle(ctx, ctx.workspace, articleId),
		);
		return null;
	},
});
