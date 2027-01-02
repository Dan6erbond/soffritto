import { keyBy, mapValues, uniq, uniqBy } from "es-toolkit";
import type { z } from "zod";
import { foldText } from "#/lib/fold-text";
import type { InferListArgs, OfferArgs } from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import { timeOf } from "#/lib/recipes/minutes";
import { addUpNutrition, divideNutrition } from "#/lib/recipes/nutrition";
import { withKnownUses } from "#/lib/recipes/uses";
import { type Language, languageSchema } from "#/lib/schemas/common/localized";
import {
	type createRecipeSchema,
	type RecipeLine,
	recipeFieldsSchema,
	type updateRecipeSchema,
} from "#/lib/schemas/recipe";
import { measureRegionOf } from "#/lib/units";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { withAudit } from "./audit";
import type {
	ArchiveCtx,
	AuthedMutationCtx,
	FileReader,
	Reader,
	Writer,
} from "./context";
import { fail } from "./errors";
import {
	restoreFiles,
	restorePhoto,
	saveFiles,
	savePhoto,
	showFiles,
	withPhotoUrl,
} from "./files";
import { resolveLines } from "./recipe_contents";
import { importSourceFileIds } from "./recipe_imports";
import { saveLines } from "./recipe_lines";
import { ingredientsOf, pathToRecipe, recipesIn } from "./recipe_uses";
import { getTags, saveTags } from "./tags";
import { withAuthors } from "./users";
import { listOfWorkspace, offerFromWorkspace } from "./workspace_lists";

/** Null for an unknown address and for a recipe of another workspace. */
export async function getRecipe(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const id = ctx.db.normalizeId("recipes", address);
	const recipe = id && (await ctx.db.get(id));
	return recipe?.workspaceId === workspace._id ? recipe : null;
}

/** The recipe from a web page, also an archived one. */
export function getRecipeFrom(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	url: string,
) {
	return ctx.db
		.query("recipes")
		.withIndex("by_workspaceId_and_source_url", (q) =>
			q.eq("workspaceId", workspace._id).eq("source.url", url),
		)
		.first();
}

export async function requireRecipe(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	id: string,
) {
	return (await getRecipe(ctx, workspace, id)) ?? fail("recipe_not_found");
}

/** Adds what cards, badges and the page show, with one read for each tag. */
async function enrichRecipes<
	Recipe extends Pick<
		Doc<"recipes">,
		"tagIds" | "photoId" | "steps" | "extraMinutes"
	>,
>(ctx: FileReader, recipes: Recipe[]) {
	const tagIds = uniq(recipes.flatMap((recipe) => recipe.tagIds));
	const tags = keyBy(await getTags(ctx, tagIds), ({ _id }) => _id);
	return Promise.all(
		recipes.map(async (recipe) => ({
			...(await withPhotoUrl(ctx, recipe)),
			...timeOf(recipe),
			tags: recipe.tagIds.flatMap((id) => tags[id] ?? []),
		})),
	);
}

/** What one portion has, also from the recipes in it. */
async function nutritionOf(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
) {
	const region = measureRegionOf(workspace);
	const { lines, unclear } = await resolveLines(ctx, recipe, region);
	const { total, gaps } = addUpNutrition(lines, region);
	return {
		perPortion: divideNutrition(total, recipe.servings),
		gaps: uniqBy(
			[
				...gaps.map(({ ingredient, reason }) => ({
					kind: "ingredient" as const,
					id: ingredient._id,
					reason,
				})),
				...unclear.map(({ _id }) => ({
					kind: "recipe" as const,
					id: _id,
					reason: "recipe" as const,
				})),
			],
			({ id }) => id,
		),
	};
}

/** A recipe, or an old version of it, with everything that its page shows. */
export async function showRecipe(
	ctx: QueryCtx,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
) {
	const [[shown], ingredients, recipes, sourceFiles, nutrition] =
		await Promise.all([
			enrichRecipes(ctx, [recipe]),
			ingredientsOf(ctx, recipe),
			recipesIn(ctx, recipe),
			showFiles(ctx, recipe.sourceFileIds),
			nutritionOf(ctx, workspace, recipe),
		]);
	return withAuthors(ctx, {
		...shown,
		ingredients,
		recipes: recipes.map(withName),
		sourceFiles,
		nutrition,
	});
}

export async function previewRecipe(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const recipe = await getRecipe(ctx, workspace, address);
	if (!recipe) return null;
	const [shown] = await enrichRecipes(ctx, [recipe]);
	return withName(shown);
}

/** Pickers and badges call the title of every kind of record its name. */
export const withName = <Recipe extends Pick<Doc<"recipes">, "title">>(
	recipe: Recipe,
) => ({ ...recipe, name: recipe.title });

export async function listRecipes(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	args: InferListArgs<typeof recipeList> & { language: Language },
) {
	const { page, ...paging } = await listOfWorkspace(ctx, workspace, args, {
		config: recipeList,
		table: "recipes",
		toRow: (recipe) => ({
			...recipe,
			...timeOf(recipe),
			ingredientIds: recipe.lines.flatMap(({ item }) =>
				"ingredientId" in item ? [item.ingredientId] : [],
			),
		}),
	});
	return { ...paging, page: await enrichRecipes(ctx, page) };
}

/** What a picker offers. */
export async function offerRecipes(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	args: OfferArgs & { language: Language },
) {
	const { page, ...paging } = await offerFromWorkspace(
		ctx,
		"recipes",
		workspace,
		args,
	);
	return { ...paging, page: page.map(withName) };
}

/** The recipes that have a title, as someone typed it in any language. */
async function matchRecipe(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
	title: string,
) {
	const wanted = foldText(title.trim());
	if (!wanted) return null;
	for (const language of languageSchema.options) {
		const recipe = await ctx.db
			.query("recipes")
			.withIndex(
				`by_workspaceId_and_archivedAt_and_sortName_${language}`,
				(q) =>
					q
						.eq("workspaceId", _id)
						.eq("archivedAt", undefined)
						// Which language it is makes no difference to the type.
						.eq(`sortName.${language}` as "sortName.en", wanted),
			)
			.first();
		if (recipe) return withName(recipe);
	}
	return null;
}

export const matchRecipes = (
	ctx: Reader,
	workspace: Doc<"workspaces">,
	titles: string[],
) => Promise.all(titles.map((title) => matchRecipe(ctx, workspace, title)));

/** Refuses recipes of other workspaces, and those that this one is in. */
async function checkRecipesIn(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	lines: Pick<RecipeLine, "item">[],
	recipeId?: Id<"recipes">,
) {
	for (const { item } of lines) {
		if (!("recipeId" in item)) continue;
		await requireRecipe(ctx, workspace, item.recipeId);
		const path = recipeId && (await pathToRecipe(ctx, item.recipeId, recipeId));
		if (!path) continue;
		const between = await Promise.all(
			path.slice(0, -1).map((id) => requireRecipe(ctx, workspace, id)),
		);
		fail(
			"recipe_in_itself",
			between.map(({ title }) => title),
		);
	}
}

export async function createRecipe(
	ctx: AuthedMutationCtx,
	workspace: Doc<"workspaces">,
	{
		tags,
		lines,
		steps,
		sourceFiles = [],
		importId,
		...values
	}: z.output<typeof createRecipeSchema>,
) {
	const imported = importId
		? await importSourceFileIds(ctx, workspace, importId)
		: undefined;
	const savedLines = await saveLines(ctx, workspace, lines);
	await checkRecipesIn(ctx, workspace, savedLines);
	const writer = imported
		? withAudit(ctx.unauditedDb, ctx.user.id, imported.createdWith)
		: ctx.db;
	const recipeId = await writer.insert("recipes", {
		workspaceId: workspace._id,
		...(await savePhoto(ctx, workspace, values)),
		sourceFileIds: await saveFiles(
			ctx,
			workspace,
			sourceFiles,
			[],
			imported?.fileIds,
		),
		tagIds: await saveTags(ctx, workspace, tags),
		lines: savedLines,
		steps: withKnownUses(steps, savedLines),
	});
	if (imported) {
		await ctx.db.patch("chats", imported.chat._id, { recipeId });
	}
	return recipeId;
}

/** Everything of a change to a recipe that is more than a value to store, but its photo. */
async function saveContents(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
	{
		tags,
		lines,
		steps,
	}: Pick<z.output<typeof updateRecipeSchema>, "tags" | "lines" | "steps">,
) {
	const savedLines = lines && (await saveLines(ctx, workspace, lines));
	if (savedLines) {
		await checkRecipesIn(ctx, workspace, savedLines, recipe._id);
	}
	return {
		...(tags && { tagIds: await saveTags(ctx, workspace, tags) }),
		...(savedLines && { lines: savedLines }),
		// Someone else may have removed a line that these steps use, or the other way round.
		...((savedLines || steps) && {
			steps: withKnownUses(steps ?? recipe.steps, savedLines ?? recipe.lines),
		}),
	};
}

export async function updateRecipe(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
	values: z.output<typeof updateRecipeSchema>,
) {
	const { tags, lines, steps, sourceFiles = [], ...changes } = values;
	const contents = { tags, lines, steps };
	const { sourceFileIds } = recipe;
	await ctx.db.patch("recipes", recipe._id, {
		...(await saveContents(ctx, workspace, recipe, contents)),
		...(await savePhoto(ctx, workspace, changes, recipe.photoId)),
		// Present but undefined means that someone removed them all.
		...("sourceFiles" in values && {
			sourceFileIds: await saveFiles(
				ctx,
				workspace,
				sourceFiles,
				sourceFileIds,
			),
		}),
	});
}

/** What a version didn't have yet is cleared. */
const noFields = mapValues(recipeFieldsSchema.shape, () => undefined);

/** Changes a recipe back to an old version of it, which is one more change. */
export async function restoreRecipeVersion(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
	version: Doc<"recipes">,
) {
	const { lines, steps, ...values } =
		recipeFieldsSchema.safeParse(version).data ?? fail("version_outdated");
	const tags = await getTags(ctx, version.tagIds);
	await ctx.db.patch("recipes", recipe._id, {
		...noFields,
		...values,
		...(await saveContents(ctx, workspace, recipe, {
			tags: tags.map(({ name }) => name),
			lines,
			steps,
		})),
		photoId: await restorePhoto(ctx, version.photoId, recipe.photoId),
		sourceFileIds: await restoreFiles(
			ctx,
			version.sourceFileIds,
			recipe.sourceFileIds,
		),
	});
}

export async function archiveRecipe(ctx: ArchiveCtx, recipe: Doc<"recipes">) {
	await ctx.archive("recipes", recipe);
}

export async function restoreRecipe(ctx: ArchiveCtx, recipe: Doc<"recipes">) {
	await ctx.restore("recipes", recipe);
}
