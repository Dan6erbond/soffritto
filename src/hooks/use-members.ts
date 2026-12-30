import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "../../convex/_generated/api";
import { useWorkspace } from "./use-workspace";

export const membersQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.members.list, { workspaceId: _id });

/** Everyone in the open workspace. The members page has loaded them already. */
export function useMembers() {
	return useSuspenseQuery(membersQuery(useWorkspace())).data;
}
