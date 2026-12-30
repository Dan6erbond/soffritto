import { createFileRoute } from "@tanstack/react-router";
import { UserCard } from "#/components/admin/user-card";
import { choiceItems } from "#/components/choices/choice-items";
import { loadFirstPage } from "#/components/lists/first-page";
import { ListToolbar } from "#/components/lists/list-toolbar";
import { ListSkeleton, ListView } from "#/components/lists/list-view";
import { Page } from "#/components/page";
import { isLastAdminQuery } from "#/hooks/use-instance";
import { useList } from "#/hooks/use-list";
import type { InferColumnTexts } from "#/lib/lists/list-config";
import { userList } from "#/lib/lists/users";
import { instanceRoleSchema } from "#/lib/schemas/user";
import { instanceRoleLabels } from "#/lib/user";
import { m } from "#/paraglide/messages";
import { api } from "../../../../convex/_generated/api";

export const Route = createFileRoute("/_authed/admin/users")({
	loader: async ({ context: { queryClient }, location }) => {
		const [firstPage] = await Promise.all([
			loadFirstPage(queryClient, {
				query: api.admin.listUsers,
				args: {},
				config: userList,
				location,
			}),
			queryClient.ensureQueryData(isLastAdminQuery),
		]);
		return { crumb: m.users_title(), firstPage };
	},
	shouldReload: false,
	component: Users,
	pendingComponent: ListSkeleton,
});

const texts: InferColumnTexts<typeof userList> = {
	joinedAt: { header: m.user_joined },
	username: { header: m.field_username },
	email: { header: m.field_email },
	role: {
		header: m.user_role,
		options: () => choiceItems(instanceRoleSchema, instanceRoleLabels),
	},
	isSuspended: { header: m.user_is_suspended },
};

function Users() {
	const { firstPage } = Route.useLoaderData();
	const { table, ...list } = useList({
		query: api.admin.listUsers,
		args: {},
		config: userList,
		texts,
		firstPage,
	});

	return (
		<Page title={m.users_title()}>
			<ListToolbar table={table} />
			{/* Never empty without a filter, because the admin who looks is in it. */}
			<ListView list={list} empty={null}>
				{(user) => <UserCard user={user} />}
			</ListView>
		</Page>
	);
}
