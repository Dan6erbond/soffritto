import { chunk, sortBy } from "es-toolkit";
import { useLocalized } from "#/hooks/use-localized";
import { useRecordSearch } from "#/hooks/use-record-search";
import { useWorkspace } from "#/hooks/use-workspace";
import { foldText } from "#/lib/fold-text";
import { PAGE_SIZE } from "#/lib/lists/query";
import type { EntityKind } from "#/lib/schemas/entity";
import { getLocale } from "#/paraglide/runtime";
import { entityTypes } from "./entity-types";

/** Names that fit exactly first, then those that start with the text. */
const rankOf = (name: string, wanted: string) =>
	name === wanted ? 0 : name.startsWith(wanted) ? 1 : 2;

/** `useRecordSearch` for several kinds at once. A component always asks for the same ones. */
export function useEntitySearch(
	kinds: EntityKind[],
	typed: string | undefined,
) {
	const { _id: workspaceId } = useWorkspace();
	const localize = useLocalized();
	const searches = kinds.map((kind) => ({
		kind,
		// biome-ignore lint/correctness/useHookAtTopLevel: the kinds never change.
		...useRecordSearch(
			entityTypes[kind].search,
			{ workspaceId, language: getLocale() },
			typed,
		),
	}));

	const wanted = foldText(typed?.trim() ?? "");
	const pages = searches.map(({ kind, found }) =>
		chunk(
			found.map((entity) => ({ ...entity, kind })),
			PAGE_SIZE,
		),
	);
	const count = Math.max(...pages.map(({ length }) => length));
	// Sorted page by page, so that nothing moves up into what someone is reading.
	const found = Array.from({ length: count }, (_, index) =>
		sortBy(
			pages.flatMap((ofKind) => ofKind[index] ?? []),
			[
				({ name }) =>
					wanted && rankOf(foldText(localize(name)?.value ?? ""), wanted),
			],
		),
	).flat();

	return {
		found,
		isSearching: searches.some(({ isSearching }) => isSearching),
		hasExactMatch: searches.some(({ hasExactMatch }) => hasExactMatch),
		isDone: searches.every(({ isDone }) => isDone),
		canLoadMore: searches.some(({ canLoadMore }) => canLoadMore),
		loadMore: () => {
			for (const search of searches) if (search.canLoadMore) search.loadMore();
		},
	};
}
