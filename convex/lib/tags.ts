import { uniq } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import type { OfferArgs } from "#/lib/lists/query";
import type { Doc, Id } from "../_generated/dataModel";
import type { Reader, Writer } from "./context";
import { fail } from "./errors";
import { findOrCreateByName } from "./named";
import { pageOfOffers } from "./offers";

const MAX_TAGS = 500;

function tagsOf(ctx: Reader, { _id }: Doc<"workspaces">) {
	return ctx.db
		.query("tags")
		.withIndex("by_workspaceId_and_searchText", (q) =>
			q.eq("workspaceId", _id),
		);
}

function tagsNamed(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
	foldedName: string,
) {
	return ctx.db
		.query("tags")
		.withIndex("by_workspaceId_and_searchText", (q) =>
			q.eq("workspaceId", _id).eq("searchText", foldedName),
		);
}

/** The known tags used to classify imported recipe tags. */
export function listTags(ctx: Reader, workspace: Doc<"workspaces">) {
	return tagsOf(ctx, workspace).take(MAX_TAGS);
}

/** What a picker offers. */
export function offerTags(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	args: OfferArgs,
) {
	return pageOfOffers<Doc<"tags">>(args, {
		all: () => tagsOf(ctx, workspace),
		search: (words) =>
			ctx.db
				.query("tags")
				.withSearchIndex("search_text", (q) =>
					q.search("searchText", words).eq("workspaceId", workspace._id),
				),
		named: (name) => tagsNamed(ctx, workspace, name),
	});
}

/** The tags that someone picked, without unknown ids. */
export async function getPickedTags(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	ids: string[],
) {
	const known = ids.map((id) => ctx.db.normalizeId("tags", id));
	const tags = await getTags(
		ctx,
		known.filter((id) => id !== null),
	);
	return tags.filter(({ workspaceId }) => workspaceId === workspace._id);
}

function findTag(ctx: Reader, workspace: Doc<"workspaces">, name: string) {
	return tagsNamed(ctx, workspace, foldText(name.trim())).first();
}

export async function getTags(ctx: Reader, ids: Id<"tags">[]) {
	const tags = await Promise.all(ids.map((id) => ctx.db.get("tags", id)));
	return tags.filter((tag) => tag !== null);
}

/** Turns the names that someone hands in with a record into the `tagIds` to store. */
export async function saveTags(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	names: string[],
) {
	const ids = await findOrCreateByName(names, {
		nameOf: (name) => name,
		find: async (name) => (await findTag(ctx, workspace, name))?._id,
		create: (name) =>
			ctx.db.insert("tags", { workspaceId: workspace._id, name }),
	});
	return uniq(ids);
}

export async function renameTag(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	id: Id<"tags">,
	name: string,
) {
	const tag = await ctx.db.get("tags", id);
	if (tag?.workspaceId !== workspace._id) return fail("tag_not_found");
	const other = await findTag(ctx, workspace, name);
	if (other && other._id !== id) fail("tag_exists");
	await ctx.db.patch("tags", id, { name });
}
