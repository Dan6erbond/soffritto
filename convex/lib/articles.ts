import type { z } from "zod";
import { foldText } from "#/lib/fold-text";
import type { updateArticleSchema } from "#/lib/schemas/grocery";
import type { Doc, Id } from "../_generated/dataModel";
import type { ArchiveCtx, Reader, Writer } from "./context";
import { fail } from "./errors";
import { requireGroceryList } from "./grocery_lists";

/** Fails the same way for an unknown article and for one of another workspace. */
export async function requireArticle(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	id: Id<"articles">,
) {
	const article = await ctx.db.get("articles", id);
	if (article?.workspaceId !== workspace._id) fail("article_not_found");
	return article;
}

/** The article with this name, also if it's archived. Ignores case and accents. */
export function findArticle(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
	name: string,
) {
	return ctx.db
		.query("articles")
		.withIndex("by_workspaceId_and_searchText", (q) =>
			q.eq("workspaceId", _id).eq("searchText", foldText(name.trim())),
		)
		.first();
}

export function createArticle(
	ctx: Writer,
	{ _id: workspaceId }: Doc<"workspaces">,
	name: string,
) {
	return ctx.db.insert("articles", {
		workspaceId,
		name,
		category: "household",
	});
}

export async function updateArticle(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ _id }: Doc<"articles">,
	changes: z.output<typeof updateArticleSchema>,
) {
	const { name, usualListId } = changes;
	const other = name && (await findArticle(ctx, workspace, name));
	if (other && other._id !== _id) fail("article_exists");
	if (usualListId) await requireGroceryList(ctx, workspace, usualListId);
	await ctx.db.patch("articles", _id, changes);
}

export async function archiveArticle(
	ctx: ArchiveCtx,
	article: Doc<"articles">,
) {
	await ctx.archive("articles", article);
}

export async function restoreArticle(
	ctx: ArchiveCtx,
	article: Doc<"articles">,
) {
	await ctx.restore("articles", article);
}
