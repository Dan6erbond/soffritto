import { filter } from "convex-helpers/server/filter";
import { stream } from "convex-helpers/server/stream";
import type { z } from "zod";
import { foodHasName } from "#/lib/food";
import { ingredientList } from "#/lib/lists/ingredients";
import type { InferListArgs } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import type {
	createIngredientSchema,
	findIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import type { Doc, Id } from "../_generated/dataModel";
import schema from "../schema";
import type { Reader, Writer } from "./context";
import { fail } from "./errors";
import { paginateList, searchWords } from "./lists";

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
) {
	return ctx.db
		.query("ingredients")
		.withSearchIndex("search_text", (q) =>
			q.search("searchText", text).eq("workspaceId", _id),
		);
}

export function listIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{
		language,
		...args
	}: InferListArgs<typeof ingredientList> & { language: Language },
) {
	const asksForArchived = args.filters.some(({ id }) => id === "archived");
	const isListed = ({ archivedAt }: Doc<"ingredients">) =>
		asksForArchived || archivedAt === undefined;
	const readBy =
		(
			index:
				| "by_workspaceId"
				| "by_workspaceId_and_updatedAt"
				| `by_workspaceId_and_sortName_${Language}`,
		) =>
		(order: "asc" | "desc") =>
			stream(ctx.db, schema)
				.query("ingredients")
				.withIndex(index, (q) => q.eq("workspaceId", workspace._id))
				.order(order)
				.filterWith(async (ingredient) => isListed(ingredient));

	return paginateList(ingredientList, args, {
		sources: {
			name: readBy(`by_workspaceId_and_sortName_${language}`),
			created: readBy("by_workspaceId"),
			updated: readBy("by_workspaceId_and_updatedAt"),
		},
		searchSource: (text) =>
			filter(searchIngredients(ctx, workspace, text), isListed),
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
		const similar = await searchIngredients(
			ctx,
			workspace,
			searchWords(name),
		).take(50);
		const found = similar.find(
			(ingredient) =>
				ingredient._id !== except && foodHasName(ingredient, name),
		);
		if (found) return found;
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
	ctx: Writer,
	{ _id, archivedAt = Date.now() }: Doc<"ingredients">,
) {
	await ctx.db.patch("ingredients", _id, { archivedAt });
}

export async function restoreIngredient(
	ctx: Writer,
	{ _id }: Doc<"ingredients">,
) {
	await ctx.db.patch("ingredients", _id, { archivedAt: undefined });
}
