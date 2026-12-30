import type {
	DocumentByName,
	GenericDatabaseWriter,
	GenericDataModel,
	GenericMutationCtx,
	TableNamesInDataModel,
} from "convex/server";
import { Triggers } from "convex-helpers/server/triggers";
import { foldText } from "#/lib/fold-text";
import type { DataModel } from "../_generated/dataModel";

const ROWS_PER_REBUILD = 100;

type SearchTexts<Model extends GenericDataModel> = {
	[Table in TableNamesInDataModel<Model>]?: (
		doc: DocumentByName<Model, Table>,
	) => string;
};

/**
 * Keeps `searchText` up to date in the given tables, each with a function that makes
 * the text from a record.
 */
export function createSearch<Model extends GenericDataModel>(
	searchTexts: SearchTexts<Model>,
) {
	type Table = TableNamesInDataModel<Model>;
	const tables = Object.keys(searchTexts) as Table[];

	async function fillSearchText(
		db: GenericDatabaseWriter<Model>,
		table: Table,
		doc: DocumentByName<Model, Table>,
	) {
		const searchText = foldText(searchTexts[table]?.(doc) ?? "");
		if (searchText === doc.searchText) return;
		await db.patch(table, doc._id as never, { searchText } as never);
	}

	const triggers = new Triggers<Model>();
	for (const table of tables) {
		triggers.register(table, async ({ innerDb }, { newDoc }) => {
			if (newDoc) await fillSearchText(innerDb, table, newDoc);
		});
	}

	/** Fills one batch of a table, and returns where the next one starts. */
	async function rebuildSearchText(
		{ db }: Pick<GenericMutationCtx<Model>, "db">,
		table: Table,
		cursor: string | null,
	) {
		const { page, isDone, continueCursor } = await db
			.query(table)
			.paginate({ cursor, numItems: ROWS_PER_REBUILD });
		for (const doc of page) await fillSearchText(db, table, doc);
		return isDone ? null : continueCursor;
	}

	return { tables, triggers, rebuildSearchText };
}

/** Every table that people can search, with its function from `src/lib/`. */
export const { tables, triggers, rebuildSearchText } = createSearch<DataModel>(
	{},
);
