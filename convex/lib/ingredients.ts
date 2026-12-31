import { isEqual, orderBy } from "es-toolkit";
import type { z } from "zod";
import { foodFits, foodHasName, isCalled } from "#/lib/food";
import { generateId } from "#/lib/id";
import { ingredientList } from "#/lib/lists/ingredients";
import { type InferListArgs, toListQuery } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type {
	createIngredientSchema,
	findIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import type { Doc, Id } from "../_generated/dataModel";
import type { ArchiveCtx, FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";
import { savePhoto, withPhotoUrl } from "./files";
import { searchWords } from "./lists";
import { listOfWorkspace, searchWorkspace } from "./workspace_lists";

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

export function listIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	args: InferListArgs<typeof ingredientList> & { language: Language },
) {
	return listOfWorkspace(ctx, workspace, args, {
		config: ingredientList,
		table: "ingredients",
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
		for await (const ingredient of searchWorkspace(
			ctx,
			"ingredients",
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

/**
 * Gives an ingredient more measures, and returns the id of each. One that it has already,
 * in any language, is used instead, and gets its weight if nobody had weighed it.
 */
export async function addMeasures(
	ctx: Writer,
	{ _id, measures: existing = [] }: Doc<"ingredients">,
	added: Omit<Measure, "id">[],
) {
	const measures = [...existing];
	const ids = added.map((measure) => {
		const index = measures.findIndex(({ name }) =>
			Object.values(measure.name).some((wanted) => isCalled(name, wanted)),
		);
		if (index === -1) {
			const id = generateId();
			measures.push({ id, ...measure });
			return id;
		}
		const known = measures[index];
		measures[index] = { ...known, amount: known.amount ?? measure.amount };
		return known.id;
	});
	if (!isEqual(measures, existing)) {
		await ctx.db.patch("ingredients", _id, { measures });
	}
	return ids;
}

/** Long enough for the endings that a plural adds or takes away. */
const withoutEnding = (word: string) =>
	word.slice(0, Math.max(2, word.length - 3));

/**
 * The ingredient that a line of a recipe means, also in the singular or plural. One that
 * isn't archived goes first.
 */
export async function matchIngredient(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	name: string,
) {
	const text = withoutEnding(searchWords(name));
	if (!text) return null;
	const similar = await searchWorkspace(ctx, "ingredients", workspace, text, {
		onlyActive: false,
	}).take(MAX_SIMILAR);
	const fitting = similar.filter((ingredient) => foodFits(ingredient, name));
	const [best = null] = orderBy(
		fitting,
		[
			({ archivedAt }) => archivedAt !== undefined,
			(ingredient) => foodFits(ingredient, name),
		],
		["asc", "desc"],
	);
	return best;
}

export function matchIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	names: string[],
) {
	return Promise.all(
		names.map((name) => matchIngredient(ctx, workspace, name)),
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
