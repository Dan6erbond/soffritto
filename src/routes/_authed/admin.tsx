import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { NotFoundPage } from "#/components/error-pages";
import { AppFrame } from "#/components/navigation/app-frame";
import { adminItems } from "#/components/navigation/items";
import { LeaveAdmin } from "#/components/navigation/leave-admin";
import { meQuery, useMe } from "#/hooks/use-me";
import { workspacesQuery } from "#/hooks/use-workspace";
import { isAdmin } from "#/lib/permissions";
import { m } from "#/paraglide/messages";

/** Everything under admin/ is for the admins of the instance. */
export const Route = createFileRoute("/_authed/admin")({
	beforeLoad: async ({ context }) => {
		const me = await context.queryClient.ensureQueryData(meQuery);
		if (!isAdmin(me)) throw notFound();
	},
	loader: async ({ context }) => {
		await context.queryClient.ensureQueryData(workspacesQuery);
		return { crumb: m.admin_title() };
	},
	component: AdminLayout,
	notFoundComponent: NotFoundPage,
});

function AdminLayout() {
	// Someone can lose the role while the page is open.
	if (!isAdmin(useMe())) return <NotFoundPage />;

	return (
		<AppFrame switcher={<LeaveAdmin />} items={adminItems} jobs={{}}>
			<Outlet />
		</AppFrame>
	);
}
