import { isEqual, omitBy, orderBy } from "es-toolkit";
import type { z } from "zod";
import { foldText } from "#/lib/fold-text";
import { foodFits, foodHasName, foodInLanguage, isCalled } from "#/lib/food";
import { generateId } from "#/lib/id";
import { ingredientList } from "#/lib/lists/ingredients";
import type { InferListArgs, OfferArgs } from "#/lib/lists/query";
import { type Language, languageSchema } from "#/lib/schemas/common/localized";
import {
	type FoodFields,
	foodFieldsSchema,
	type Measure,
} from "#/lib/schemas/food";
import {
	type SuggestedFood,
	suggestedFoodSchema,
} from "#/lib/schemas/food-data";
import {
	type EnteredIngredient,
	type findIngredientSchema,
	matchedFoodSchema,
	type updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type {
	ArchiveCtx,
	AuthedMutationCtx,
	FileReader,
	Reader,
	Writer,
} from "./context";
import { type Counter, linkedFoodCount } from "./counts";
import { fail } from "./errors";
import { savePhoto, withPhotoUrl } from "./files";
import { isImportingFoods } from "./food_imports";
import { countFoods, readFoods, searchFoods } from "./foods";
import { advanceJob, startJob } from "./jobs";
import { searchWords } from "./lists";
import { usesOf } from "./recipe_uses";
import { withAuthors } from "./users";
import {
	listOfWorkspace,
	offerFromWorkspace,
	searchWorkspace,
} from "./workspace_lists";
import { getWorkspace } from "./workspaces";

/** How many search results to compare with a name. */
const MAX_SIMILAR = 50;

const MAX_SUGGESTIONS = 5;
/** Foods that the workspace has already are read, but not suggested. */
const MAX_FOODS_READ = 30;
const FOODS_PER_BATCH = 50;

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

/** An ingredient with the address of its photo. */
export async function previewIngredient(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const ingredient = await getIngredient(ctx, workspace, address);
	return ingredient && withPhotoUrl(ctx, ingredient);
}

/** All about an ingredient, with the people who created and last changed it. */
export async function showIngredient(
	ctx: QueryCtx,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const ingredient = await previewIngredient(ctx, workspace, address);
	return ingredient && withAuthors(ctx, ingredient);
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

/** What a picker offers. The ones in recipes are for filtering recipes. */
export async function offerIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{
		onlyInRecipes,
		...args
	}: OfferArgs & { language: Language; onlyInRecipes?: boolean },
) {
	const { page, ...paging } = await offerFromWorkspace(
		ctx,
		"ingredients",
		workspace,
		args,
	);
	if (!onlyInRecipes) return { ...paging, page };
	const uses = await Promise.all(
		page.map(({ _id }) =>
			usesOf(ctx, workspace, { ingredientId: _id }).first(),
		),
	);
	return { ...paging, page: page.filter((_, index) => uses[index]) };
}

/** The ingredients that someone picked, also archived ones, without unknown ids. */
export async function getPickedIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	ids: string[],
) {
	const found = await Promise.all(
		ids.map((id) => getIngredient(ctx, workspace, id)),
	);
	return found.filter((ingredient) => ingredient !== null);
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

/** The best matches for each of many names, without archived ones. */
export const findIngredients = (
	ctx: Reader,
	workspace: Doc<"workspaces">,
	names: string[],
) =>
	Promise.all(
		names.map(async (name) => ({
			name,
			matches: await searchWorkspace(
				ctx,
				"ingredients",
				workspace,
				searchWords(name),
				{
					onlyActive: true,
				},
			).take(3),
		})),
	);

export async function isPartOfOthers(ctx: Reader, id: Id<"ingredients">) {
	const part = await ctx.db
		.query("ingredients")
		.withIndex("by_partOf", (q) => q.eq("partOf.ingredientId", id))
		.first();
	return part !== null;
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

/** With the `food` it's made from, the ingredient is linked to that. */
export async function createIngredient(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	values: EnteredIngredient,
	food?: Doc<"foods">,
) {
	if (food && (await getIngredientOfFood(ctx, workspace, food))) {
		fail("food_already_linked");
	}
	await checkPartOf(ctx, workspace, values);
	return ctx.db.insert("ingredients", {
		workspaceId: workspace._id,
		...(await savePhoto(ctx, workspace, values)),
		foodIds: food && { [food.source]: food._id },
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

/** The ingredient that is linked to a food, also if it's archived. */
function getIngredientOfFood(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	{ _id, source }: Pick<Doc<"foods">, "_id" | "source">,
) {
	return ctx.db
		.query("ingredients")
		.withIndex(`by_workspaceId_and_foodIds_${source}`, (q) =>
			q.eq("workspaceId", workspace._id).eq(`foodIds.${source}`, _id),
		)
		.unique();
}

/**
 * An ingredient that could be this food, because it has the same name in the same
 * language. Across languages a name can mean two things: "Paprika" is a spice in
 * English, and a vegetable in German.
 */
async function findNamesake(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	food: Doc<"foods">,
) {
	for (const language of languageSchema.options) {
		const name = food.name[language];
		if (!name) continue;
		const namesakes = await ctx.db
			.query("ingredients")
			.withIndex(
				`by_workspaceId_and_archivedAt_and_sortName_${language}`,
				(q) =>
					q
						.eq("workspaceId", workspace._id)
						.eq("archivedAt", undefined)
						.eq(`sortName.${language}`, foldText(name)),
			)
			.take(MAX_SIMILAR);
		const namesake = namesakes.find(
			// Without a name in this language, `sortName` holds one in another.
			(ingredient) =>
				ingredient.name[language] && !ingredient.foodIds?.[food.source],
		);
		if (namesake) return namesake;
	}
	return null;
}

/** Links an ingredient to a food, which fills in only what is still missing. */
async function linkFood(
	ctx: Writer,
	ingredient: Doc<"ingredients">,
	food: Doc<"foods">,
) {
	const missing = omitBy(
		foodFieldsSchema.parse(food),
		(_, field) => ingredient[field] !== undefined,
	);
	await ctx.db.patch("ingredients", ingredient._id, {
		...missing,
		foodIds: { ...ingredient.foodIds, [food.source]: food._id },
	});
}

/** Copies a food into the workspace, unless it has it already. */
async function addFood(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	food: Doc<"foods">,
) {
	const linked = await getIngredientOfFood(ctx, workspace, food);
	if (linked) return linked._id;
	const namesake = await findNamesake(ctx, workspace, food);
	if (namesake) {
		await linkFood(ctx, namesake, food);
		return namesake._id;
	}
	return createIngredient(ctx, workspace, foodFieldsSchema.parse(food), food);
}

/** The ingredient for a food that someone picked, which is also theirs to use again. */
export async function pickFood(
	ctx: Writer & ArchiveCtx,
	workspace: Doc<"workspaces">,
	food: Doc<"foods">,
) {
	const id = await addFood(ctx, workspace, food);
	await restoreIngredient(ctx, await requireIngredient(ctx, workspace, id));
	return id;
}

/** Foods that match a text and that the workspace doesn't have yet. */
export async function suggestFoods(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	text: string,
) {
	const suggestions: SuggestedFood[] = [];
	if (!text.trim()) return suggestions;
	let read = 0;
	for await (const food of searchFoods(ctx, text)) {
		if (!(await getIngredientOfFood(ctx, workspace, food))) {
			suggestions.push(suggestedFoodSchema.parse(food));
		}
		read += 1;
		if (suggestions.length === MAX_SUGGESTIONS || read === MAX_FOODS_READ) {
			break;
		}
	}
	return suggestions;
}

/**
 * How many foods aren't linked to an ingredient of the workspace. Null while foods are
 * being imported, because the number would keep rising.
 */
export async function countNewFoods(
	ctx: Counter & Reader,
	{ _id: namespace }: Doc<"workspaces">,
) {
	if (await isImportingFoods(ctx)) return null;
	const [all, linked] = await Promise.all([
		countFoods(ctx),
		linkedFoodCount.sum(ctx, { namespace }),
	]);
	return all - linked;
}

export async function startAddingFoods(
	ctx: AuthedMutationCtx,
	{ _id: workspaceId }: Doc<"workspaces">,
) {
	if (await isImportingFoods(ctx)) fail("job_running");
	const total = await countFoods(ctx);
	await startJob(ctx, { kind: "addFoods", workspaceId, total });
}

/** Adds one batch of all foods, and returns where the next one starts. */
export async function addFoodBatch(
	ctx: Writer,
	job: Doc<"jobs">,
	cursor: string | null,
): Promise<string | null> {
	if (!job.workspaceId) throw new Error("Foods are added to a workspace.");
	const workspace = await getWorkspace(ctx, job.workspaceId);
	const { page, isDone, continueCursor } = await readFoods(ctx, {
		cursor,
		numItems: FOODS_PER_BATCH,
	});
	// One after the other, because two foods can have the same name.
	for (const food of page) await addFood(ctx, workspace, food);
	await advanceJob(ctx, job, { done: page.length });
	return isDone ? null : continueCursor;
}

/** The food that has this name, also in the singular or plural, in the same language. */
async function findFoodCalled(ctx: Reader, name: FoodFields["name"]) {
	for (const language of languageSchema.options) {
		const text = name[language];
		if (!text) continue;
		const similar = await searchFoods(ctx, withoutEnding(text)).take(
			MAX_SIMILAR,
		);
		const fits = (food: Doc<"foods">) =>
			foodFits(foodInLanguage(food, language), text);
		const [best] = orderBy(similar.filter(fits), [fits], ["desc"]);
		if (best) return best;
	}
}

/** The starter foods that lines of a recipe mean, in the language that it's written in. */
export const matchFoods = (ctx: Reader, names: string[], language: Language) =>
	Promise.all(
		names.map(async (name) => {
			const food = await findFoodCalled(ctx, { [language]: name });
			return food ? matchedFoodSchema.parse(food) : null;
		}),
	);

/**
 * An ingredient that someone has only named, while writing a recipe. What the starter
 * foods know about it comes along.
 */
export async function createNamedIngredient(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	named: Pick<FoodFields, "name" | "category">,
) {
	const food = await findFoodCalled(ctx, named.name);
	if (!food) return createIngredient(ctx, workspace, named);
	const category = named.category === "other" ? food.category : named.category;
	return addFood(ctx, workspace, { ...food, category });
}
