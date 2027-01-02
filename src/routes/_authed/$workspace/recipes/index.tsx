import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CookingPot, Plus } from "lucide-react";
import { useMemo } from "react";
import { loadFirstPage } from "#/components/lists/first-page";
import { ListToolbar } from "#/components/lists/list-toolbar";
import { ListSkeleton, ListView } from "#/components/lists/list-view";
import { Page } from "#/components/page";
import { RecipeCard } from "#/components/recipes/recipe-card";
import { buttonVariants } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { useList } from "#/hooks/use-list";
import { useTags } from "#/hooks/use-tags";
import { useWorkspace } from "#/hooks/use-workspace";
import { newRecipeLink } from "#/lib/links";
import type { InferColumnTexts } from "#/lib/lists/list-config";
import { recipeList } from "#/lib/lists/recipes";
import { pickLanguage } from "#/lib/schemas/common/localized";
import type { Entity } from "#/lib/schemas/entity";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";

const textsOf = (
	tags: { _id: string; name: string }[],
	ingredients: Entity[],
): InferColumnTexts<typeof recipeList> => ({
	name: { header: m.recipe_title },
	created: { header: m.sort_created },
	updated: { header: m.sort_updated },
	tags: {
		header: m.recipe_tags,
		options: () => tags.map(({ _id, name }) => ({ value: _id, label: name })),
	},
	ingredients: {
		header: m.recipe_ingredients,
		options: () =>
			ingredients.map(({ _id, name }) => ({
				value: _id,
				label: pickLanguage(name, getLocale())?.value ?? "",
			})),
	},
	totalMinutes: { header: m.recipe_total_minutes },
	activeMinutes: { header: m.recipe_active_minutes },
	archived: { header: m.archived },
});

const listOf = ({ _id: workspaceId }: Pick<MemberWorkspace, "_id">) => ({
	query: api.recipes.list,
	args: { workspaceId, language: getLocale() },
	config: recipeList,
});

export const Route = createFileRoute("/_authed/$workspace/recipes/")({
	loader: async ({ context: { queryClient, workspace }, location }) => ({
		firstPage: await loadFirstPage(queryClient, {
			...listOf(workspace),
			location,
		}),
	}),
	shouldReload: false,
	pendingComponent: () => (
		<Page title={m.recipes_title()} wide>
			<ListSkeleton />
		</Page>
	),
	component: Recipes,
});

function Recipes() {
	const { firstPage } = Route.useLoaderData();
	const workspace = useWorkspace();
	const tags = useTags();
	const { data: ingredients } = useQuery(
		convexQuery(api.ingredients.listUsed, { workspaceId: workspace._id }),
	);
	const { table, ...list } = useList({
		...listOf(workspace),
		texts: useMemo(() => textsOf(tags, ingredients ?? []), [tags, ingredients]),
		firstPage,
	});

	return (
		<Page title={m.recipes_title()} actions={<AddRecipe />} wide>
			<ListToolbar table={table} />
			<ListView list={list} empty={<NoRecipes />}>
				{(recipe) => <RecipeCard recipe={recipe} />}
			</ListView>
		</Page>
	);
}

function AddRecipe() {
	return (
		<Link {...newRecipeLink(useWorkspace())} className={buttonVariants()}>
			<Plus />
			{m.recipe_add()}
		</Link>
	);
}

function NoRecipes() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<CookingPot />
				</EmptyMedia>
				<EmptyTitle>{m.recipes_none()}</EmptyTitle>
				<EmptyDescription>{m.recipes_none_hint()}</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<AddRecipe />
			</EmptyContent>
		</Empty>
	);
}
