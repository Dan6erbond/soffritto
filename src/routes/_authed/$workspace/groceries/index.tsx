import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { groceryListsQuery } from "#/hooks/use-groceries";
import { groceryListLink } from "#/lib/links";

/** Opens the default list. */
export const Route = createFileRoute("/_authed/$workspace/groceries/")({
	beforeLoad: async ({ context: { queryClient, workspace } }) => {
		const [first] = await queryClient.ensureQueryData(
			groceryListsQuery(workspace),
		);
		if (!first) throw notFound();
		throw redirect(groceryListLink(workspace, first));
	},
});
