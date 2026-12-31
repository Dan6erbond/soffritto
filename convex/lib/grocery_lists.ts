import { sortBy } from "es-toolkit";
import type { z } from "zod";
import type { updateGroceryListSchema } from "#/lib/schemas/grocery";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { ArchiveCtx, Reader, Writer } from "./context";
import { fail } from "./errors";

const MAX_LISTS = 20;
const MAX_ARCHIVED = 100;
const WORKSPACES_PER_BATCH = 100;

type Workspace = Pick<Doc<"workspaces">, "_id">;

/** The lists in the order of the workspace. The first one is the default. */
export function listGroceryLists(ctx: Reader, { _id }: Workspace) {
	return ctx.db
		.query("groceryLists")
		.withIndex("by_workspaceId_and_archivedAt_and_position", (q) =>
			q.eq("workspaceId", _id).eq("archivedAt", undefined),
		)
		.take(MAX_LISTS);
}

/** The ones that were archived last come first. */
export function listArchivedGroceryLists(ctx: Reader, { _id }: Workspace) {
	return ctx.db
		.query("groceryLists")
		.withIndex("by_workspaceId_and_archivedAt_and_position", (q) =>
			q.eq("workspaceId", _id).gt("archivedAt", undefined),
		)
		.order("desc")
		.take(MAX_ARCHIVED);
}

/** Fails the same way for an unknown list and for one of another workspace. */
export async function requireGroceryList(
	ctx: Reader,
	workspace: Workspace,
	id: Id<"groceryLists">,
) {
	const list = await ctx.db.get("groceryLists", id);
	if (list?.workspaceId !== workspace._id) fail("grocery_list_not_found");
	return list;
}

/** Nothing can be put on an archived list. */
export async function requireActiveGroceryList(
	...args: Parameters<typeof requireGroceryList>
) {
	const list = await requireGroceryList(...args);
	if (list.archivedAt !== undefined) fail("grocery_list_not_found");
	return list;
}

/** The place after all other lists. Refuses one list too many. */
async function nextPosition(ctx: Reader, workspace: Workspace) {
	const lists = await listGroceryLists(ctx, workspace);
	if (lists.length >= MAX_LISTS) fail("too_many_grocery_lists");
	return (lists.at(-1)?.position ?? -1) + 1;
}

/** Without a name, it's the first list, which the interface names. */
export async function createGroceryList(
	ctx: Writer,
	workspace: Workspace,
	name?: string,
) {
	return ctx.db.insert("groceryLists", {
		workspaceId: workspace._id,
		name,
		position: await nextPosition(ctx, workspace),
	});
}

export async function updateGroceryList(
	ctx: Writer,
	{ _id }: Doc<"groceryLists">,
	changes: z.output<typeof updateGroceryListSchema>,
) {
	await ctx.db.patch("groceryLists", _id, changes);
}

/** Lists that someone else added meanwhile, and that aren't named here, come last. */
export async function sortGroceryLists(
	ctx: Writer,
	workspace: Workspace,
	order: Id<"groceryLists">[],
) {
	const lists = await listGroceryLists(ctx, workspace);
	const placeOf = ({ _id }: Doc<"groceryLists">) => {
		const index = order.indexOf(_id);
		return index === -1 ? order.length : index;
	};
	const sorted = sortBy(lists, [placeOf]);
	for (const [position, list] of sorted.entries()) {
		if (list.position === position) continue;
		await ctx.db.patch("groceryLists", list._id, { position });
	}
}

export async function archiveGroceryList(
	ctx: Reader & ArchiveCtx,
	workspace: Workspace,
	list: Doc<"groceryLists">,
) {
	if (list.archivedAt !== undefined) return;
	const lists = await listGroceryLists(ctx, workspace);
	if (lists.length === 1) fail("last_grocery_list");
	await ctx.archive("groceryLists", list);
}

/** It comes back as the last one, so that the default list stays. */
export async function restoreGroceryList(
	ctx: Writer & ArchiveCtx,
	workspace: Workspace,
	list: Doc<"groceryLists">,
) {
	if (list.archivedAt === undefined) return;
	const position = await nextPosition(ctx, workspace);
	await ctx.db.patch("groceryLists", list._id, { position });
	await ctx.restore("groceryLists", list);
}

/**
 * Gives one batch of workspaces from before there were groceries their first list, and
 * returns where the next one starts.
 */
export async function addMissingGroceryLists(
	{ db }: Pick<MutationCtx, "db">,
	cursor: string | null,
) {
	const { page, isDone, continueCursor } = await db
		.query("workspaces")
		.paginate({ cursor, numItems: WORKSPACES_PER_BATCH });
	for (const { _id: workspaceId, createdBy } of page) {
		const [list] = await listGroceryLists({ db }, { _id: workspaceId });
		if (list) continue;
		await db.insert("groceryLists", {
			workspaceId,
			position: 0,
			createdBy,
			updatedBy: createdBy,
			updatedAt: Date.now(),
		});
	}
	return isDone ? null : continueCursor;
}
