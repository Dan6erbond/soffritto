import type { WithoutSystemFields } from "convex/server";
import { isEqual, pick } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import { foodSearchText, foodSortName } from "#/lib/food";
import type { GroceryThing } from "#/lib/schemas/grocery";
import { sortNameOf } from "#/lib/sort-name";
import { typedKeys } from "#/lib/typed-keys";
import type { Doc } from "../_generated/dataModel";
import type { DatabaseWriter, MutationCtx } from "../_generated/server";
import type { Reader } from "./context";
import { searchWords } from "./lists";

const MAX_FOUND = 20;

/** What a row copies from its record. */
type Choice = WithoutSystemFields<Doc<"groceryChoices">>;

export const choiceOfIngredient = (ingredient: Doc<"ingredients">): Choice => ({
	workspaceId: ingredient.workspaceId,
	item: { ingredientId: ingredient._id },
	category: ingredient.category,
	isStaple: ingredient.isStaple ?? false,
	sortName: foodSortName(ingredient),
	searchText: foldText(foodSearchText(ingredient)),
	archivedAt: ingredient.archivedAt,
});

export const choiceOfArticle = (article: Doc<"articles">): Choice => ({
	workspaceId: article.workspaceId,
	item: { articleId: article._id },
	category: article.category,
	isStaple: article.isStaple ?? false,
	// An article has one name, which is the same in every language.
	sortName: sortNameOf({ en: article.name }),
	searchText: foldText(article.name),
	archivedAt: article.archivedAt,
});

function findChoice({ db }: Reader, item: GroceryThing) {
	const choices = db.query("groceryChoices");
	const found =
		"ingredientId" in item
			? choices.withIndex("by_ingredient", (q) =>
					q.eq("item.ingredientId", item.ingredientId),
				)
			: choices.withIndex("by_article", (q) =>
					q.eq("item.articleId", item.articleId),
				);
	return found.unique();
}

export async function syncChoice(db: DatabaseWriter, choice: Choice) {
	const row = await findChoice({ db }, choice.item);
	if (!row) {
		await db.insert("groceryChoices", choice);
	} else if (!isEqual(pick(row, typedKeys(choice)), choice)) {
		await db.patch("groceryChoices", row._id, choice);
	}
}

/** Everything that isn't archived and fits a name that someone types, best match first. */
export async function searchChoices(
	{ db }: Reader,
	{ _id }: Pick<Doc<"workspaces">, "_id">,
	text: string,
) {
	const words = searchWords(text);
	if (!words) return [];
	return db
		.query("groceryChoices")
		.withSearchIndex("search_text", (q) =>
			q
				.search("searchText", words)
				.eq("workspaceId", _id)
				.eq("archivedAt", undefined),
		)
		.take(MAX_FOUND);
}

const ROWS_PER_BATCH = 100;

/** Gives one batch of ingredients their rows, and returns where the next one starts. */
export async function fillChoices(
	{ db }: Pick<MutationCtx, "db">,
	cursor: string | null,
) {
	const { page, isDone, continueCursor } = await db
		.query("ingredients")
		.paginate({ cursor, numItems: ROWS_PER_BATCH });
	for (const ingredient of page) {
		await syncChoice(db, choiceOfIngredient(ingredient));
	}
	return isDone ? null : continueCursor;
}
