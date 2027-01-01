import { keyBy, uniq } from "es-toolkit";
import type { z } from "zod";
import type { InferListArgs } from "#/lib/lists/query";
import { toListQuery } from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import { totalMinutes } from "#/lib/recipes/minutes";
import { withKnownUses } from "#/lib/recipes/uses";
import type { Language } from "#/lib/schemas/common/localized";
import type {
	createRecipeSchema,
	updateRecipeSchema,
} from "#/lib/schemas/recipe";
import type { Doc } from "../_generated/dataModel";
import type { ArchiveCtx, FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";
import { savePhoto, withPhotoUrl } from "./files";
import { saveLines } from "./recipe_lines";
import { ingredientsOf } from "./recipe_uses";
import { getTags, saveTags } from "./tags";
import { listOfWorkspace } from "./workspace_lists";

const MAX_OFFERED = 20;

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
			totalMinutes: totalMinutes(recipe),
			tags: recipe.tagIds.flatMap((id) => tags[id] ?? []),
		})),
	);
}

/** A recipe with everything that its page shows. */
export async function showRecipe(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const recipe = await getRecipe(ctx, workspace, address);
	if (!recipe) return null;
	const [[shown], ingredients] = await Promise.all([
		enrichRecipes(ctx, [recipe]),
		ingredientsOf(ctx, recipe),
	]);
	return { ...shown, ingredients };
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
			totalMinutes: totalMinutes(recipe),
			ingredientIds: recipe.lines.map(({ item }) => item.ingredientId),
		}),
	});
	return { ...paging, page: await enrichRecipes(ctx, page) };
}

/** The best matches for a title that someone is typing, without archived ones. */
export async function offerRecipes(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	{ text, language }: { text: string; language: Language },
) {
	const { page } = await listRecipes(ctx, workspace, {
		...toListQuery(recipeList, recipeList.parse("")),
		search: text,
		language,
		paginationOpts: { numItems: MAX_OFFERED, cursor: null },
	});
	return page.map(withName);
}

export async function createRecipe(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ tags, lines, steps, ...values }: z.output<typeof createRecipeSchema>,
) {
	const savedLines = await saveLines(ctx, workspace, lines);
	return ctx.db.insert("recipes", {
		workspaceId: workspace._id,
		...(await savePhoto(ctx, workspace, values)),
		tagIds: await saveTags(ctx, workspace, tags),
		lines: savedLines,
		steps: withKnownUses(steps, savedLines),
	});
}

export async function updateRecipe(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	recipe: Doc<"recipes">,
	{ tags, lines, steps, ...changes }: z.output<typeof updateRecipeSchema>,
) {
	const { _id, photoId } = recipe;
	const savedLines = lines && (await saveLines(ctx, workspace, lines));
	await ctx.db.patch("recipes", _id, {
		...(await savePhoto(ctx, workspace, changes, photoId)),
		...(tags && { tagIds: await saveTags(ctx, workspace, tags) }),
		...(savedLines && { lines: savedLines }),
		// Someone else may have removed a line that these steps use, or the other way round.
		...((savedLines || steps) && {
			steps: withKnownUses(steps ?? recipe.steps, savedLines ?? recipe.lines),
		}),
	});
}

export async function archiveRecipe(ctx: ArchiveCtx, recipe: Doc<"recipes">) {
	await ctx.archive("recipes", recipe);
}

export async function restoreRecipe(ctx: ArchiveCtx, recipe: Doc<"recipes">) {
	await ctx.restore("recipes", recipe);
}
