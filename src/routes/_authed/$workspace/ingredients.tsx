import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Carrot, Plus } from "lucide-react";
import { useMemo } from "react";
import { choiceItems } from "#/components/choices/choice-items";
import {
	AddAllFoods,
	hasFoodsQuery,
} from "#/components/ingredients/add-all-foods";
import { IngredientCard } from "#/components/ingredients/ingredient-card";
import { JobBanner } from "#/components/jobs/job-banner";
import { loadFirstPage } from "#/components/lists/first-page";
import { ListToolbar } from "#/components/lists/list-toolbar";
import { ListSkeleton, ListView } from "#/components/lists/list-view";
import { Page } from "#/components/page";
import { buttonVariants } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { useFoodCategories } from "#/hooks/use-food-categories";
import { useList } from "#/hooks/use-list";
import { useWorkspace } from "#/hooks/use-workspace";
import { foodCategoryLabels } from "#/lib/food-categories";
import { behindDrawer, newIngredientLink } from "#/lib/links";
import { ingredientList } from "#/lib/lists/ingredients";
import type { InferColumnTexts } from "#/lib/lists/list-config";
import type { FoodCategory } from "#/lib/schemas/food";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";

const textsOf = (
	categories: FoodCategory[],
): InferColumnTexts<typeof ingredientList> => ({
	name: { header: m.field_name },
	created: { header: m.sort_created },
	updated: { header: m.sort_updated },
	category: {
		header: m.food_category,
		options: () => choiceItems(categories, foodCategoryLabels),
	},
	withoutNutrition: { header: m.ingredient_without_nutrition },
	archived: { header: m.archived },
});

const listOf = ({ _id: workspaceId }: Pick<MemberWorkspace, "_id">) => ({
	query: api.ingredients.list,
	args: { workspaceId, language: getLocale() },
	config: ingredientList,
});

export const Route = createFileRoute("/_authed/$workspace/ingredients")({
	loader: async ({ context: { queryClient, workspace }, location }) => {
		const [firstPage] = await Promise.all([
			loadFirstPage(queryClient, { ...listOf(workspace), location }),
			queryClient.ensureQueryData(hasFoodsQuery(workspace)),
		]);
		return { crumb: m.ingredients_title(), firstPage };
	},
	shouldReload: false,
	pendingComponent: () => (
		<Page title={m.ingredients_title()}>
			<ListSkeleton />
		</Page>
	),
	component: Ingredients,
});

function Ingredients() {
	const { firstPage } = Route.useLoaderData();
	const categories = useFoodCategories();
	const { table, ...list } = useList({
		...listOf(useWorkspace()),
		texts: useMemo(() => textsOf(categories), [categories]),
		firstPage,
	});

	return (
		<Page title={m.ingredients_title()} actions={<AddButtons />}>
			<JobBanner kind="addFoods" />
			<ListToolbar table={table} />
			<ListView list={list} empty={<NoIngredients />}>
				{(ingredient) => <IngredientCard ingredient={ingredient} />}
			</ListView>
			<Outlet />
		</Page>
	);
}

function AddButtons() {
	return (
		<div className="flex flex-wrap gap-2">
			<AddAllFoods />
			<AddIngredient />
		</div>
	);
}

function AddIngredient() {
	return (
		<Link
			{...newIngredientLink(useWorkspace())}
			{...behindDrawer}
			className={buttonVariants()}
		>
			<Plus />
			{m.ingredient_add()}
		</Link>
	);
}

function NoIngredients() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<Carrot />
				</EmptyMedia>
				<EmptyTitle>{m.ingredients_none()}</EmptyTitle>
				<EmptyDescription>{m.ingredients_none_hint()}</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<AddButtons />
			</EmptyContent>
		</Empty>
	);
}
