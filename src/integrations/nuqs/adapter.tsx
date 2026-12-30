import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	type unstable_AdapterInterface as AdapterInterface,
	unstable_createAdapterProvider as createAdapterProvider,
	type unstable_UpdateUrlFunction as UpdateUrlFunction,
} from "nuqs/adapters/custom";
import { useCallback, useMemo } from "react";
import { fromSearchParams, toSearchParams } from "#/lib/lists/search-params";

// nuqs ships an adapter for TanStack Router, but it adds the query twice when a
// route keeps search parameters (retainSearchParams). This one only uses `navigate`.
function useRouterAdapter(): AdapterInterface {
	const navigate = useNavigate();
	const search = useRouterState({ select: (state) => state.location.search });
	const updateUrl = useCallback<UpdateUrlFunction>(
		(params, options) => {
			void navigate({
				to: ".",
				search: fromSearchParams(params) as never,
				hash: true,
				replace: options.history === "replace",
				resetScroll: options.scroll,
			});
		},
		[navigate],
	);
	return {
		searchParams: useMemo(() => toSearchParams(search), [search]),
		updateUrl,
	};
}

export const NuqsAdapter = createAdapterProvider(useRouterAdapter);
