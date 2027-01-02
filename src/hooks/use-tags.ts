import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

export const tagsQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.tags.list, { workspaceId: _id });

/** All tags of the open workspace, live. */
export function useTags() {
	const { data = [] } = useQuery(tagsQuery(useWorkspace()));
	return data;
}
