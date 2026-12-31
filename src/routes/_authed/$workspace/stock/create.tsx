import { createFileRoute } from "@tanstack/react-router";
import { RouteDrawer } from "#/components/route-drawer";
import { PutAwayOrSetUp } from "#/components/stock/put-away";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, stockLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/stock/create")({
	loader: () => ({ crumb: m.stock_add() }),
	component: CreatePage,
});

function CreatePage() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const leave = () =>
		navigate({ ...stockLink(workspace), ...behindDrawer, replace: true });

	return (
		<RouteDrawer title={m.stock_add()} leave={leave}>
			<PutAwayOrSetUp onSaved={leave} />
		</RouteDrawer>
	);
}
