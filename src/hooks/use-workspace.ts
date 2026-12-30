import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound, useParams } from "@tanstack/react-router";
import { api } from "../../convex/_generated/api";

export const workspacesQuery = convexQuery(api.workspaces.list, {});

export const workspaceQuery = (slug: string) =>
	convexQuery(api.workspaces.getBySlug, { slug });

/** The open workspace, live. The `/$workspace` route has loaded it already. */
export function useWorkspace() {
	const slug = useParams({
		from: "/_authed/$workspace",
		select: (params) => params.workspace,
	});
	const { data: workspace } = useSuspenseQuery(workspaceQuery(slug));
	if (!workspace) throw notFound();
	return workspace;
}
