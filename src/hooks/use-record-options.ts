import { convexQuery } from "@convex-dev/react-query";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { UseRecordOptions } from "#/lib/lists/list-config";
import { MAX_PICKED } from "#/lib/lists/query";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { useLocalized } from "./use-localized";
import { useRecordSearch } from "./use-record-search";
import { useWorkspace } from "./use-workspace";

const argsOfPicked = (
	{ _id: workspaceId }: ReturnType<typeof useWorkspace>,
	ids: string[],
) => (ids.length > 0 ? { workspaceId, ids: ids.slice(0, MAX_PICKED) } : "skip");

/** The tags of the workspace, to filter by. */
export const useTagOptions: UseRecordOptions = (typed, ids) => {
	const workspace = useWorkspace();
	const { found, ...search } = useRecordSearch(
		api.tags.search,
		{ workspaceId: workspace._id },
		typed,
	);
	const { data: picked = [] } = useQuery({
		...convexQuery(api.tags.getPicked, argsOfPicked(workspace, ids)),
		placeholderData: keepPreviousData,
	});
	const optionOf = ({ _id, name }: (typeof found)[number]) => ({
		value: _id,
		label: name,
	});
	return {
		...search,
		found: found.map(optionOf),
		picked: picked.map(optionOf),
	};
};

/** The ingredients that are in any recipe, to filter recipes by. */
export const useUsedIngredientOptions: UseRecordOptions = (typed, ids) => {
	const workspace = useWorkspace();
	const localize = useLocalized();
	const { found, ...search } = useRecordSearch(
		api.ingredients.search,
		{
			workspaceId: workspace._id,
			language: getLocale(),
			onlyInRecipes: true,
		},
		typed,
	);
	const { data: picked = [] } = useQuery({
		...convexQuery(api.ingredients.getPicked, argsOfPicked(workspace, ids)),
		placeholderData: keepPreviousData,
	});
	const optionOf = ({ _id, name }: (typeof found)[number]) => ({
		value: _id,
		label: localize(name)?.value ?? "",
	});
	return {
		...search,
		found: found.map(optionOf),
		picked: picked.map(optionOf),
	};
};
