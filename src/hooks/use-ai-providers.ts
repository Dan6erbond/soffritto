import { convexQuery, useConvexAction } from "@convex-dev/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { ListedAiProvider } from "#/lib/schemas/ai-provider";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

export const aiProvidersQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.aiProviders.list, { workspaceId: _id });

/** The AI providers of the open workspace, live. For owners only. */
export function useAiProviders() {
	return useSuspenseQuery(aiProvidersQuery(useWorkspace())).data;
}

/** Asks a saved provider for its models, once when it opens. That also tests its key. */
export function useAiProviderCheck({ _id }: Pick<ListedAiProvider, "_id">) {
	const { _id: workspaceId } = useWorkspace();
	const check = useConvexAction(api.aiProviders.check);
	return useQuery({
		queryKey: ["aiProviders", "check", _id],
		queryFn: () => check({ workspaceId, providerId: _id }),
		staleTime: 0,
		retry: false,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	});
}
