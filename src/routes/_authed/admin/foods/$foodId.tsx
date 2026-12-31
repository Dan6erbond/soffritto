import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { FoodDetails } from "#/components/foods/food-details";
import { RouteDrawer } from "#/components/route-drawer";
import { useLocalized } from "#/hooks/use-localized";
import { adminFoodsLink, behindDrawer } from "#/lib/links";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";

const foodQuery = (foodId: string) => convexQuery(api.foods.get, { foodId });

export const Route = createFileRoute("/_authed/admin/foods/$foodId")({
	loader: async ({ context: { queryClient }, params }) => {
		const food = await queryClient.ensureQueryData(foodQuery(params.foodId));
		if (!food) throw notFound();
		return { crumb: pickLanguage(food.name, getLocale())?.value ?? "" };
	},
	component: FoodDrawer,
});

function FoodDrawer() {
	const { data: food } = useSuspenseQuery(foodQuery(Route.useParams().foodId));
	const localize = useLocalized();
	const navigate = Route.useNavigate();
	if (!food) return null;
	const name = localize(food.name);

	return (
		<RouteDrawer
			title={name?.value ?? ""}
			lang={name?.language}
			leave={() =>
				navigate({ ...adminFoodsLink, ...behindDrawer, replace: true })
			}
		>
			<p className="text-sm text-muted-foreground">{m.food_read_only()}</p>
			<FoodDetails food={food} />
		</RouteDrawer>
	);
}
