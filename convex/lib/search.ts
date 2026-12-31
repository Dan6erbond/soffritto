import type {
	DocumentByName,
	GenericDatabaseWriter,
	GenericDataModel,
	GenericMutationCtx,
	TableNamesInDataModel,
} from "convex/server";
import { Triggers } from "convex-helpers/server/triggers";
import { isEqual, pick } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import { foodSearchText, foodSortName } from "#/lib/food";
import { typedKeys } from "#/lib/typed-keys";
import type { DataModel } from "../_generated/dataModel";

const ROWS_PER_REBUILD = 100;

type DerivedTexts<Model extends GenericDataModel> = {
	[Table in TableNamesInDataModel<Model>]?: {
		searchText: (doc: DocumentByName<Model, Table>) => string;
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
		const searchText = foldText(derive.searchText(doc));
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

	return { tables, triggers, rebuildTable };
}

/** Every table that people can search, with its functions from `src/lib/`. */
export const { tables, triggers, rebuildTable } = createSearch<DataModel>({
	foods: { searchText: foodSearchText, sortName: foodSortName },
	ingredients: { searchText: foodSearchText, sortName: foodSortName },
});
