import { z } from "zod";
import {
	type DataTableConfig,
	getResolvedConfig,
} from "#/lib/data-table-config";
import type {
	DataTableQuery,
	FilterableColumnId,
	SortableColumnId,
} from "#/lib/data-table-types";
import {
	FILTER_OPERATORS,
	getFilterOperators,
	getIsValidFilterValue,
	JOIN_OPERATORS,
} from "#/lib/data-table-utils";
import { typedKeys } from "#/lib/typed-keys";

export const PAGE_SIZE = 25;

export const MAX_SEARCH_LENGTH = 200;
export const MAX_PICKED = 100;

export const paginationOptsSchema = z.object({
	numItems: z.number().int().min(1).max(100),
	cursor: z.string().nullable(),
	endCursor: z.string().nullable().optional(),
	id: z.number().optional(),
});

export type PaginationOpts = z.infer<typeof paginationOptsSchema>;

/** The arguments of a query that offers records to pick, for `useRecordSearch`. */
export const offerArgsSchema = z.object({
	text: z.string().max(MAX_SEARCH_LENGTH),
	paginationOpts: paginationOptsSchema,
});
export type OfferArgs = z.infer<typeof offerArgsSchema>;

/** The ids of picked records whose names someone needs. From an address, so any text. */
export const pickedIdsSchema = z.array(z.string()).max(MAX_PICKED);

/** What a paged query returns, for its `returns`. */
export function pageOf<TItem extends z.ZodType>(item: TItem) {
	return z.object({
		page: z.array(item),
		isDone: z.boolean(),
		continueCursor: z.string(),
		splitCursor: z.string().optional(),
	});
}

/**
 * The arguments of a query that lists an entity, made from the entity's list config.
 * Fields and operators that the config doesn't offer are refused.
 */
export function listArgsOf<TData, TColumns>(
	config: DataTableConfig<TData, TColumns>,
) {
	const { columns, filterVariants, enableGlobalFilter } =
		getResolvedConfig(config);
	const filterableIds: unknown = Object.keys(filterVariants);
	const sortableIds: unknown = Object.keys(columns).filter(
		(id) => columns[id].enableSorting !== false,
	);

	return z.object({
		search: z
			.string()
			.max(enableGlobalFilter ? MAX_SEARCH_LENGTH : 0)
			.describe(
				"Words that a record has to contain. The best match comes first.",
			),
		filters: z
			.array(
				z
					.object({
						id: z
							.enum(filterableIds as FilterableColumnId<TColumns>[])
							.describe("What to compare"),
						operator: z
							.enum(typedKeys(FILTER_OPERATORS))
							.describe("How to compare"),
						value: z
							.union([z.string(), z.array(z.string())])
							.describe("A list for inArray and notInArray, else a text"),
					})
					.refine(({ id, operator, value }) => {
						const variant = filterVariants[id];
						return (
							getFilterOperators(variant).some(
								(option) => option.value === operator,
							) &&
							getIsValidFilterValue({
								id,
								operator,
								value,
								variant,
								filterId: id,
							})
						);
					}),
			)
			.max(20),
		joinOperator: z
			.enum(JOIN_OPERATORS)
			.describe("Whether all conditions have to be true, or any"),
		sort: z
			.object({
				id: z
					.enum(sortableIds as SortableColumnId<TColumns>[])
					.describe("What to sort by"),
				desc: z.boolean().describe("Whether the last or highest comes first"),
			})
			.describe("Not used with a search"),
		paginationOpts: paginationOptsSchema,
	});
}

type ListArgs<TColumns> = z.infer<
	ReturnType<typeof listArgsOf<unknown, TColumns>>
>;

/** The arguments of a list's query, such as `InferListArgs<typeof ingredientList>`. */
export type InferListArgs<TConfig> =
	TConfig extends DataTableConfig<infer _TRow, infer TColumns>
		? ListArgs<TColumns>
		: never;

export type ListQuery<TColumns> = Omit<ListArgs<TColumns>, "paginationOpts">;

/** The part of a list's address that Convex needs, from `config.parse` or Dice UI's state. */
export function toListQuery<TData, TColumns>(
	config: DataTableConfig<TData, TColumns>,
	query: DataTableQuery<
		FilterableColumnId<TColumns>,
		SortableColumnId<TColumns>
	>,
): ListQuery<TColumns> {
	const [sort = config.defaultQuery.sorting[0]] = query.sorting;
	if (!sort) throw new Error("A list config needs a defaultSorting.");
	return {
		search: query.globalFilter.trim().slice(0, MAX_SEARCH_LENGTH),
		filters: query.filters.map(({ id, operator, value }) => ({
			id,
			operator,
			value,
		})),
		joinOperator: query.joinOperator,
		sort: { id: sort.id, desc: sort.desc },
	};
}
