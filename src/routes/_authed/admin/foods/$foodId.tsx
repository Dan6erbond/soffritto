import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { FoodDetails } from "#/components/foods/food-details";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useLocalized } from "#/hooks/use-localized";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { adminFoodsLink } from "#/lib/links";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "../../../../../convex/_generated/api";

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
	const drawer = useRouteDrawer(() =>
		navigate({ ...adminFoodsLink, replace: true }),
	);
	if (!food) return null;
	const name = localize(food.name);

	return (
		<Sheet {...drawer}>
			<SheetContent>
				<SheetHeader>
					<SheetTitle lang={name?.language}>{name?.value}</SheetTitle>
					<SheetDescription>{m.food_read_only()}</SheetDescription>
				</SheetHeader>
				<div className="overflow-y-auto px-4 pb-4">
					<FoodDetails food={food} />
				</div>
			</SheetContent>
		</Sheet>
	);
}
