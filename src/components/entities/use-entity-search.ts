import { convexQuery } from "@convex-dev/react-query";
import { useQueries } from "@tanstack/react-query";
import { isEqual, sortBy } from "es-toolkit";
import { useState } from "react";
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

/** Names that fit exactly first, then those that start with the text. */
const rankOf = (name: string, wanted: string) =>
	name === wanted ? 0 : name.startsWith(wanted) ? 1 : 2;

/** The records to offer for what someone is typing. */
export function useEntitySearch(kinds: EntityKind[], typed: string) {
	const workspace = useWorkspace();
	const localize = useLocalized();
	const text = typed.trim();
	const [searched] = useDebounceValue(text, 150);
	const results = useQueries({
		queries: kinds.map((kind) => entitySearchQuery(kind, workspace, searched)),
	});
	const isPending = results.some((result) => result.isPending);
	const current = results.flatMap(({ data = [] }, index) =>
		data.map((entity) => ({ ...entity, kind: kinds[index] })),
	);
	// `useQueries` can't keep previous data. Without it, the list would lose its highlight.
	const [last, setLast] = useState(current);
	if (!isPending && !isEqual(last, current)) setLast(current);
	const data = isPending ? last : current;
	const isSearching = isPending || searched !== text;

	const nameOf = (entity: (typeof data)[number]) =>
		foldText(localize(entity.name)?.value ?? "");
	const wanted = foldText(text);
	// The search has sorted the records of one kind already.
	const found =
		kinds.length > 1 && wanted
			? sortBy(data, [(entity) => rankOf(nameOf(entity), wanted)])
			: data;
	return {
		isSearching,
		// Someone who types fast and presses Enter must not pick from the last results.
		found: isSearching
			? found.filter((entity) => nameOf(entity).includes(wanted))
			: found,
		hasExactMatch: data.some((entity) => nameOf(entity) === wanted),
	};
}
