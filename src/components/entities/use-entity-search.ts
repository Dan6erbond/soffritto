import { convexQuery } from "@convex-dev/react-query";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDebounceValue } from "usehooks-ts";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { foldText } from "#/lib/fold-text";
import type { EntityKind } from "#/lib/schemas/entity";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { getLocale } from "#/paraglide/runtime";
import { entityTypes } from "./entity-types";

export const entitySearchQuery = (
	kind: EntityKind,
	{ _id: workspaceId }: Pick<MemberWorkspace, "_id">,
	text: string,
) =>
	convexQuery(entityTypes[kind].search, {
		workspaceId,
		text,
		language: getLocale(),
	});

/** The records to offer for what someone is typing. */
export function useEntitySearch(kind: EntityKind, typed: string) {
	const workspace = useWorkspace();
	const localize = useLocalized();
	const text = typed.trim();
	const [searched] = useDebounceValue(text, 150);
	const {
		data = [],
		isPlaceholderData,
		isPending,
	} = useQuery({
		...entitySearchQuery(kind, workspace, searched),
		placeholderData: keepPreviousData,
	});
	const isSearching = isPending || isPlaceholderData || searched !== text;

	const nameOf = (entity: (typeof data)[number]) =>
		foldText(localize(entity.name)?.value ?? "");
	const wanted = foldText(text);
	return {
		isSearching,
		// Someone who types fast and presses Enter must not pick from the last results.
		found: isSearching
			? data.filter((entity) => nameOf(entity).includes(wanted))
			: data,
		hasExactMatch: data.some((entity) => nameOf(entity) === wanted),
	};
}
