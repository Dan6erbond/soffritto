import type {
	DocumentByName,
	GenericDatabaseReader,
	GenericDatabaseWriter,
	GenericDataModel,
	GenericMutationCtx,
	TableNamesInDataModel,
} from "convex/server";
import { Triggers } from "convex-helpers/server/triggers";
import { isEqual, pick } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import { foodSearchText, foodSortName } from "#/lib/food";
import { productSearchText } from "#/lib/products";
import { recipeSearchText } from "#/lib/recipes/search-text";
import { sortNameOf } from "#/lib/sort-name";
import { typedKeys } from "#/lib/typed-keys";
import type { DataModel, Doc } from "../_generated/dataModel";
import type { DatabaseReader } from "../_generated/server";
import { ingredientsOf, recipesIn } from "./recipe_uses";
import { getTags } from "./tags";

const ROWS_PER_REBUILD = 100;

type DerivedTexts<Model extends GenericDataModel> = {
	[Table in TableNamesInDataModel<Model>]?: {
		searchText: (
			doc: DocumentByName<Model, Table>,
			/** For names of other records. When one changes, refresh this text yourself. */
			db: GenericDatabaseReader<Model>,
		) => string | Promise<string>;
		/** For tables with a `sortName`, which holds one name per language. */
		sortName?: (doc: DocumentByName<Model, Table>) => Record<string, string>;
	};
};

/**
 * Keeps `searchText` and `sortName` up to date in the given tables, each with the
 * functions that make them from a record.
 */
export function createSearch<Model extends GenericDataModel>(
	derivedTexts: DerivedTexts<Model>,
) {
	type Table = TableNamesInDataModel<Model>;
	const tables = typedKeys(derivedTexts);

	async function fillTexts(
		db: GenericDatabaseWriter<Model>,
		table: Table,
		doc: DocumentByName<Model, Table>,
	) {
		const derive = derivedTexts[table];
		if (!derive) return;
		const searchText = foldText(await derive.searchText(doc, db));
		const sortName = derive.sortName?.(doc);
		const texts = sortName ? { searchText, sortName } : { searchText };
		if (isEqual(texts, pick(doc, Object.keys(texts)))) return;
		await db.patch(table, doc._id as never, texts as never);
	}

	const triggers = new Triggers<Model>();
	for (const table of tables) {
		triggers.register(table, async ({ innerDb }, { newDoc }) => {
			if (newDoc) await fillTexts(innerDb, table, newDoc);
		});
	}

	/**
	 * Runs the triggers again for one batch of a table, and returns where the next one
	 * starts. Needs a `db` with triggers.
	 */
	async function rebuildTable(
		{ db }: Pick<GenericMutationCtx<Model>, "db">,
		table: Table,
		cursor: string | null,
	) {
		const { page, isDone, continueCursor } = await db
			.query(table)
			.paginate({ cursor, numItems: ROWS_PER_REBUILD });
		for (const doc of page) await db.patch(table, doc._id as never, {});
		return isDone ? null : continueCursor;
	}

	return { tables, triggers, fillTexts, rebuildTable };
}

async function textOfRecipe(recipe: Doc<"recipes">, db: DatabaseReader) {
	const [tags, ingredients, recipes] = await Promise.all([
		getTags({ db }, recipe.tagIds),
		ingredientsOf({ db }, recipe),
		recipesIn({ db }, recipe),
	]);
	return recipeSearchText({ ...recipe, tags, ingredients, recipes });
}

async function textOfStock(
	{ item, containerNote = "" }: Doc<"stockItems">,
	db: DatabaseReader,
) {
	const product = await db.get("products", item.productId);
	return `${product ? productSearchText(product) : ""} ${containerNote}`.trim();
}

/** Every table that people can search, with its functions from `src/lib/`. */
export const { tables, triggers, fillTexts, rebuildTable } =
	createSearch<DataModel>({
		foods: { searchText: foodSearchText, sortName: foodSortName },
		ingredients: { searchText: foodSearchText, sortName: foodSortName },
		recipes: {
			searchText: textOfRecipe,
			sortName: ({ title }) => sortNameOf(title),
		},
		products: { searchText: productSearchText },
		stockItems: { searchText: textOfStock },
		tags: { searchText: ({ name }) => name },
	});
