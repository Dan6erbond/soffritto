import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FoodSourceList } from "#/components/foods/food-source-list";
import { FoodTable, foodListArgs } from "#/components/foods/food-table";
import { loadFirstPage } from "#/components/lists/first-page";
import { Page } from "#/components/page";
import { foodSourcesQuery } from "#/hooks/use-food-sources";
import { foodList } from "#/lib/lists/foods";
import { m } from "#/paraglide/messages";
import { api } from "../../../../convex/_generated/api";

export const Route = createFileRoute("/_authed/admin/foods")({
	loader: async ({ context: { queryClient }, location }) => {
		const [firstPage] = await Promise.all([
			loadFirstPage(queryClient, {
				query: api.foods.list,
				args: foodListArgs(),
				config: foodList,
				location,
			}),
			queryClient.ensureQueryData(foodSourcesQuery),
		]);
		return { crumb: m.foods_title(), firstPage };
	},
	shouldReload: false,
	component: Foods,
});

function Foods() {
	const { firstPage } = Route.useLoaderData();

	return (
		<Page title={m.foods_title()} wide>
			<p className="text-muted-foreground">{m.foods_text()}</p>
			<FoodSourceList />
			<FoodTable firstPage={firstPage} />
			<Outlet />
		</Page>
	);
}
