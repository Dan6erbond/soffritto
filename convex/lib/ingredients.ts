import { stream } from "convex-helpers/server/stream";
import type { z } from "zod";
import { foodHasName } from "#/lib/food";
import { ingredientList } from "#/lib/lists/ingredients";
import { archivedScope } from "#/lib/lists/list-order";
import { type InferListArgs, toListQuery } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import type {
	createIngredientSchema,
	findIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import type { Doc, Id } from "../_generated/dataModel";
import schema from "../schema";
import type { ArchiveCtx, FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";
import { savePhoto, withPhotoUrl } from "./files";
import { paginateList, searchWords } from "./lists";

/** How many search results to compare with a name. */
const MAX_SIMILAR = 50;

const MAX_OFFERED = 20;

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

/** An ingredient with the address of its photo, for everything that shows one. */
export async function showIngredient(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const ingredient = await getIngredient(ctx, workspace, address);
	return ingredient && withPhotoUrl(ctx, ingredient);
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

/** The best matches for a name that someone is typing, without archived ones. */
export async function offerIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{ text, language }: { text: string; language: Language },
) {
	const { page } = await listIngredients(ctx, workspace, {
		...toListQuery(ingredientList, ingredientList.parse("")),
		search: text,
		language,
		paginationOpts: { numItems: MAX_OFFERED, cursor: null },
	});
	return page;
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

/** Refuses an ingredient that would be part of itself, also through others. */
async function checkPartOf(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{ partOf }: Pick<z.output<typeof updateIngredientSchema>, "partOf">,
	part?: Id<"ingredients">,
) {
	let wholeId = partOf?.ingredientId;
	while (wholeId) {
		if (wholeId === part) fail("ingredient_part_of_itself");
		const whole = await requireIngredient(ctx, workspace, wholeId);
		wholeId = whole.partOf?.ingredientId;
	}
}

export async function listIngredientsWithPhotos(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	args: Parameters<typeof listIngredients>[2],
) {
	const { page, ...paging } = await listIngredients(ctx, workspace, args);
	return {
		...paging,
		page: await Promise.all(page.map((row) => withPhotoUrl(ctx, row))),
	};
}

export async function createIngredient(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	values: z.output<typeof createIngredientSchema>,
) {
	await checkPartOf(ctx, workspace, values);
	return ctx.db.insert("ingredients", {
		workspaceId: workspace._id,
		...(await savePhoto(ctx, workspace, values)),
	});
}

export async function updateIngredient(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ _id, photoId }: Doc<"ingredients">,
	changes: z.output<typeof updateIngredientSchema>,
) {
	await checkPartOf(ctx, workspace, changes, _id);
	await ctx.db.patch(
		"ingredients",
		_id,
		await savePhoto(ctx, workspace, changes, photoId),
	);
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
