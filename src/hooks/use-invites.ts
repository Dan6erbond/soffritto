import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { inviteState } from "#/lib/invites";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "../../convex/_generated/api";
import { useWorkspace } from "./use-workspace";

export const invitePreviewQuery = (token: string) =>
	convexQuery(api.invites.preview, { token });

export const joinedSlugQuery = (token: string) =>
	convexQuery(api.invites.joinedSlug, { token });

export const invitesQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.invites.list, { workspaceId: _id });

/** The invites of the open workspace that still work. For owners only. */
export function useOpenInvites() {
	const { data: invites } = useSuspenseQuery(invitesQuery(useWorkspace()));
	return invites.filter((invite) => inviteState(invite) === "open");
}
