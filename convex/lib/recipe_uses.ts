import { differenceWith, isEqual, uniqWith } from "es-toolkit";
import type { Item } from "#/lib/schemas/common/item";
import type { Doc, Id } from "../_generated/dataModel";
import type { DatabaseWriter } from "../_generated/server";
import type { Reader } from "./context";

/** More than any recipe has. */
const MAX_ITEMS = 500;
const MAX_INGREDIENTS = 500;
const MAX_RECIPES = 50;

/** Every ingredient and recipe that a recipe is made of, once. */
export const itemsOf = ({ lines }: Pick<Doc<"recipes">, "lines">): Item[] =>
	uniqWith(
		lines.map(({ item }) => item),
		isEqual,
	);

/** The ingredients of a recipe, each once. */
export async function ingredientsOf(
	ctx: Reader,
	recipe: Pick<Doc<"recipes">, "lines">,
) {
	const ids = itemsOf(recipe).flatMap((item) =>
		"ingredientId" in item ? [item.ingredientId] : [],
	);
	const found = await Promise.all(
		ids.map((id) => ctx.db.get("ingredients", id)),
	);
	return found.filter((ingredient) => ingredient !== null);
}

/** Brings `recipeUses` in line with the recipe. */
export async function syncRecipeUses(
	db: DatabaseWriter,
	recipe: Pick<Doc<"recipes">, "_id" | "workspaceId" | "lines">,
) {
	const { _id: recipeId, workspaceId } = recipe;
	const items = itemsOf(recipe);
	const uses = await db
		.query("recipeUses")
		.withIndex("by_recipeId", (q) => q.eq("recipeId", recipeId))
		.take(MAX_ITEMS);
	const isSame = (a: { item: Item }, b: { item: Item }) =>
		isEqual(a.item, b.item);
	const wanted = items.map((item) => ({ workspaceId, recipeId, item }));
	for (const use of differenceWith(wanted, uses, isSame)) {
		await db.insert("recipeUses", use);
	}
	for (const { _id } of differenceWith(uses, wanted, isSame)) {
		await db.delete("recipeUses", _id);
	}
}

export function usesOf(
	ctx: Reader,
	{ _id }: Pick<Doc<"workspaces">, "_id">,
	item: Item,
) {
	const uses = ctx.db.query("recipeUses");
	return "ingredientId" in item
		? uses.withIndex("by_workspaceId_and_ingredient", (q) =>
				q.eq("workspaceId", _id).eq("item.ingredientId", item.ingredientId),
			)
		: uses.withIndex("by_workspaceId_and_recipe", (q) =>
				q.eq("workspaceId", _id).eq("item.recipeId", item.recipeId),
			);
}

/** The recipes that use an item, without archived ones. */
export async function listRecipesWith(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	item: Item,
) {
	const recipes: Doc<"recipes">[] = [];
	for await (const { recipeId } of usesOf(ctx, workspace, item)) {
		const recipe = await ctx.db.get("recipes", recipeId);
		if (recipe && recipe.archivedAt === undefined) recipes.push(recipe);
		if (recipes.length === MAX_RECIPES) break;
	}
	return recipes;
}

/** The ingredients that occur in any recipe. Reads only one use of each. */
export async function listUsedIngredients(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
) {
	const ingredients: Doc<"ingredients">[] = [];
	let last: Id<"ingredients"> | undefined;
	while (ingredients.length < MAX_INGREDIENTS) {
		const use = await ctx.db
			.query("recipeUses")
			.withIndex("by_workspaceId_and_ingredient", (q) =>
				q.eq("workspaceId", _id).gt("item.ingredientId", last),
			)
			.first();
		if (!use || !("ingredientId" in use.item)) break;
		last = use.item.ingredientId;
		const ingredient = await ctx.db.get("ingredients", last);
		if (ingredient) ingredients.push(ingredient);
	}
	return ingredients;
}
