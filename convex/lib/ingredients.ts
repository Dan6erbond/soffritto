import { stream } from "convex-helpers/server/stream";
import type { z } from "zod";
import { foodHasName } from "#/lib/food";
import { ingredientList } from "#/lib/lists/ingredients";
import { archivedScope } from "#/lib/lists/list-order";
import type { InferListArgs } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import type {
	createIngredientSchema,
	findIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import type { Doc, Id } from "../_generated/dataModel";
import schema from "../schema";
import type { ArchiveCtx, Reader, Writer } from "./context";
import { fail } from "./errors";
import { paginateList, searchWords } from "./lists";

/** How many search results to compare with a name. */
const MAX_SIMILAR = 50;

/** Null for an unknown address and for an ingredient of another workspace. */
export async function getIngredient(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const id = ctx.db.normalizeId("ingredients", address);
	const ingredient = id && (await ctx.db.get(id));
	return ingredient?.workspaceId === workspace._id ? ingredient : null;
}

export async function requireIngredient(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	id: Id<"ingredients">,
) {
	return (
		(await getIngredient(ctx, workspace, id)) ?? fail("ingredient_not_found")
	);
}

function searchIngredients(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
	text: string,
	{ onlyActive }: { onlyActive: boolean },
) {
	return ctx.db.query("ingredients").withSearchIndex("search_text", (q) => {
		const search = q.search("searchText", text).eq("workspaceId", _id);
		return onlyActive ? search.eq("archivedAt", undefined) : search;
	});
}

export function listIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{
		language,
		...args
	}: InferListArgs<typeof ingredientList> & { language: Language },
) {
	const scope = archivedScope(args);
	const ingredients = stream(ctx.db, schema).query("ingredients");
	const readBy =
		(
			index:
				| "by_workspaceId_and_archivedAt"
				| "by_workspaceId_and_archivedAt_and_updatedAt"
				| `by_workspaceId_and_archivedAt_and_sortName_${Language}`,
		) =>
		(order: "asc" | "desc") =>
			scope === "archived"
				? ingredients
						.withIndex("by_workspaceId_and_archivedAt", (q) =>
							q.eq("workspaceId", workspace._id).gt("archivedAt", undefined),
						)
						.order("desc")
				: ingredients
						.withIndex(index, (q) => {
							const all = q.eq("workspaceId", workspace._id);
							return scope === "all" ? all : all.eq("archivedAt", undefined);
						})
						.order(order);

	return paginateList(ingredientList, args, {
		sources: {
			name: readBy(`by_workspaceId_and_archivedAt_and_sortName_${language}`),
			created: readBy("by_workspaceId_and_archivedAt"),
			updated: readBy("by_workspaceId_and_archivedAt_and_updatedAt"),
		},
		searchSource: (text) =>
			searchIngredients(ctx, workspace, text, {
				onlyActive: scope === "active",
			}),
		toRow: (ingredient) => ingredient,
	});
}

/** An ingredient that already has one of these names, also as another name. */
export async function findIngredient(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{ names, except }: z.output<typeof findIngredientSchema>,
) {
	for (const name of names.filter((name) => name.trim())) {
		// Reads one by one, and stops at the first that fits.
		let read = 0;
		for await (const ingredient of searchIngredients(
			ctx,
			workspace,
			searchWords(name),
			{ onlyActive: false },
		)) {
			if (ingredient._id !== except && foodHasName(ingredient, name)) {
				return ingredient;
			}
			read += 1;
			if (read === MAX_SIMILAR) break;
		}
	}
	return null;
}

export function createIngredient(
	ctx: Writer,
	{ _id: workspaceId }: Doc<"workspaces">,
	values: z.output<typeof createIngredientSchema>,
) {
	return ctx.db.insert("ingredients", { workspaceId, ...values });
}

export async function updateIngredient(
	ctx: Writer,
	{ _id }: Doc<"ingredients">,
	changes: z.output<typeof updateIngredientSchema>,
) {
	await ctx.db.patch("ingredients", _id, changes);
}

export async function archiveIngredient(
	ctx: ArchiveCtx,
	ingredient: Doc<"ingredients">,
) {
	await ctx.archive("ingredients", ingredient);
}

export async function restoreIngredient(
	ctx: ArchiveCtx,
	ingredient: Doc<"ingredients">,
) {
	await ctx.restore("ingredients", ingredient);
}
