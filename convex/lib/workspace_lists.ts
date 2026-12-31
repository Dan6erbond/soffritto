import { stream } from "convex-helpers/server/stream";
import type { SortableColumnId } from "#/lib/data-table-types";
import type { ListConfig } from "#/lib/lists/list-config";
import { archivedScope } from "#/lib/lists/list-order";
import type { ListQuery, OfferArgs, PaginationOpts } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import type { Doc } from "../_generated/dataModel";
import schema from "../schema";
import type { Reader } from "./context";
import { paginateList } from "./lists";
import { pageOfOffers } from "./offers";

/** Tables with the fields and indexes that these lists read. */
type ListedTable = "ingredients" | "recipes";
type Workspace = Pick<Doc<"workspaces">, "_id">;

/** The records of a workspace that match a text, best match first. */
export function searchWorkspace<Table extends ListedTable>(
	ctx: Reader,
	table: Table,
	{ _id }: Workspace,
	text: string,
	{ onlyActive }: { onlyActive: boolean },
) {
	const found = ctx.db
		.query(table as "ingredients")
		.withSearchIndex("search_text", (q) => {
			const search = q.search("searchText", text).eq("workspaceId", _id);
			return onlyActive ? search.eq("archivedAt", undefined) : search;
		});
	return found as unknown as Pick<
		ReturnType<typeof ctx.db.query<Table>>,
		"paginate" | "take"
	> &
		AsyncIterable<Doc<Table>>;
}

/**
 * One page of the records of a workspace that have a name and can be archived. The list
 * config sorts by `name`, `created` and `updated`, and has an `archived` column.
 */
export function listOfWorkspace<
	Table extends ListedTable,
	TRow extends object,
	TColumns,
>(
	ctx: Reader,
	workspace: Workspace,
	{
		language,
		...args
	}: ListQuery<TColumns> & {
		paginationOpts: PaginationOpts;
		language: Language;
	},
	{
		config,
		table,
		toRow,
	}: {
		config: ListConfig<TRow, TColumns>;
		table: Table;
		toRow: (doc: Doc<Table>) => TRow;
	},
) {
	const scope = archivedScope(args);
	// Both tables have these indexes, but TypeScript can't tell for a table it doesn't know.
	const records = stream(ctx.db, schema).query(table as "ingredients");
	const readBy =
		(
			index:
				| "by_workspaceId_and_archivedAt"
				| "by_workspaceId_and_archivedAt_and_updatedAt"
				| `by_workspaceId_and_archivedAt_and_sortName_${Language}`,
		) =>
		(order: "asc" | "desc") =>
			scope === "archived"
				? records
						.withIndex("by_workspaceId_and_archivedAt", (q) =>
							q.eq("workspaceId", workspace._id).gt("archivedAt", undefined),
						)
						.order("desc")
				: records
						.withIndex(index, (q) => {
							const all = q.eq("workspaceId", workspace._id);
							return scope === "all" ? all : all.eq("archivedAt", undefined);
						})
						.order(order);
	const sources = {
		name: readBy(`by_workspaceId_and_archivedAt_and_sortName_${language}`),
		created: readBy("by_workspaceId_and_archivedAt"),
		updated: readBy("by_workspaceId_and_archivedAt_and_updatedAt"),
	} satisfies Record<string, unknown>;

	return paginateList<TRow, TColumns, Doc<Table>>(config, args, {
		sources: sources as unknown as Record<SortableColumnId<TColumns>, never>,
		searchSource: (text) =>
			searchWorkspace(ctx, table, workspace, text, {
				onlyActive: scope === "active",
			}),
		toRow,
	});
}

/** The records that a picker offers for a name, without archived ones. */
export function offerFromWorkspace<Table extends ListedTable>(
	ctx: Reader,
	table: Table,
	workspace: Workspace,
	{ language, ...args }: OfferArgs & { language: Language },
) {
	const byName = (name?: string) =>
		ctx.db
			.query(table as "ingredients")
			.withIndex(
				`by_workspaceId_and_archivedAt_and_sortName_${language}`,
				(q) => {
					const all = q
						.eq("workspaceId", workspace._id)
						.eq("archivedAt", undefined);
					return name === undefined
						? all
						: all.eq(`sortName.${language}`, name);
				},
			) as unknown as Pick<
			ReturnType<typeof ctx.db.query<Table>>,
			"paginate" | "take"
		>;
	return pageOfOffers<Doc<Table>>(args, {
		all: () => byName(),
		search: (words) =>
			searchWorkspace(ctx, table, workspace, words, { onlyActive: true }),
		named: byName,
	});
}
