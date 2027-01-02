import { uniq } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import type { Doc, Id } from "../_generated/dataModel";
import type { Reader, Writer } from "./context";
import { fail } from "./errors";
import { findOrCreateByName } from "./named";

const MAX_TAGS = 500;

function tagsOf(ctx: Reader, { _id }: Doc<"workspaces">) {
	return ctx.db
		.query("tags")
		.withIndex("by_workspaceId_and_searchText", (q) =>
			q.eq("workspaceId", _id),
		);
}

/** All tags of the workspace, by name. */
export function listTags(ctx: Reader, workspace: Doc<"workspaces">) {
	return tagsOf(ctx, workspace).take(MAX_TAGS);
}

function findTag(ctx: Reader, { _id }: Doc<"workspaces">, name: string) {
	return ctx.db
		.query("tags")
		.withIndex("by_workspaceId_and_searchText", (q) =>
			q.eq("workspaceId", _id).eq("searchText", foldText(name.trim())),
		)
		.first();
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
