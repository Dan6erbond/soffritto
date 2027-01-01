import { linkOptions } from "@tanstack/react-router";
import type { ListedFood } from "./schemas/food-data";
import type { ShownGrocery } from "./schemas/grocery";
import type { Version } from "./schemas/history";
import type { ShownIngredient } from "./schemas/ingredient";
import type { ListedInvite } from "./schemas/invite";
import type { OnboardingStep } from "./schemas/onboarding";
import type { ShownRecipe } from "./schemas/recipe";
import type { MemberWorkspace } from "./schemas/workspace";

/** Where our records live, for `<Link>`, `navigate` and `redirect`. */
export const workspaceLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace", params: { workspace: slug } });

/** Without a step, it opens the first one. */
export const onboardingLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	step?: OnboardingStep,
) =>
	step
		? linkOptions({
				to: "/$workspace/welcome/$step",
				params: { workspace: slug, step },
			})
		: linkOptions({ to: "/$workspace/welcome", params: { workspace: slug } });

export const workspaceSettingsLink = ({
	slug,
}: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/settings", params: { workspace: slug } });

export const membersLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members",
		params: { workspace: slug },
	});

export const categoriesLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/categories",
		params: { workspace: slug },
	});

export const newInviteLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members/invite",
		params: { workspace: slug },
	});

export const inviteLink = ({ token }: Pick<ListedInvite, "token">) =>
	linkOptions({ to: "/invite/$token", params: { token } });

export const adminLink = linkOptions({ to: "/admin" });

export const adminFoodsLink = linkOptions({ to: "/admin/foods" });

export const adminFoodLink = ({ _id }: Pick<ListedFood, "_id">) =>
	linkOptions({
		to: "/admin/foods/$foodId",
		params: { foodId: _id },
	});

export const usersLink = linkOptions({ to: "/admin/users" });

export const newWorkspaceLink = linkOptions({ to: "/workspaces/new" });

/**
 * For links between a page and its drawers. The page behind keeps its filters, which are
 * in the address, and its place.
 */
export const behindDrawer = { search: true, resetScroll: false } as const;

export const ingredientsLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/ingredients", params: { workspace: slug } });

export const newIngredientLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/ingredients/create",
		params: { workspace: slug },
	});

export const ingredientLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownIngredient, "_id">,
) =>
	linkOptions({
		to: "/$workspace/ingredients/$id",
		params: { workspace: slug, id: _id },
	});

export const editIngredientLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownIngredient, "_id">,
) =>
	linkOptions({
		to: "/$workspace/ingredients/$id/edit",
		params: { workspace: slug, id: _id },
	});

export const recipesLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/recipes", params: { workspace: slug } });

export const newRecipeLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/recipes/create",
		params: { workspace: slug },
	});

export const recipeLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownRecipe, "_id">,
) =>
	linkOptions({
		to: "/$workspace/recipes/$id",
		params: { workspace: slug, id: _id },
	});

export const recipeHistoryLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownRecipe, "_id">,
) =>
	linkOptions({
		to: "/$workspace/recipes/$id/history",
		params: { workspace: slug, id: _id },
	});

export const recipeVersionLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownRecipe, "_id">,
	{ id }: Pick<Version, "id">,
) =>
	linkOptions({
		to: "/$workspace/recipes/$id/history/$version",
		params: { workspace: slug, id: _id, version: id },
	});

export const editRecipeLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownRecipe, "_id">,
) =>
	linkOptions({
		to: "/$workspace/recipes/$id/edit",
		params: { workspace: slug, id: _id },
	});

export const groceriesLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/groceries", params: { workspace: slug } });

export const groceryListLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: { _id: string },
) =>
	linkOptions({
		to: "/$workspace/groceries/$list",
		params: { workspace: slug, list: _id },
	});

/** Opens over a list, which stays behind the drawer. */
export const newGroceryListLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: { _id: string },
) =>
	linkOptions({
		to: "/$workspace/groceries/$list/create",
		params: { workspace: slug, list: _id },
	});

/** The sheet for a phone that puts things on a list. */
export const addGroceriesLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: { _id: string },
) =>
	linkOptions({
		to: "/$workspace/groceries/$list/add",
		params: { workspace: slug, list: _id },
	});

/** The details of a card, over that sheet. */
export const addedGroceryLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ listId, clientId }: Pick<ShownGrocery, "listId" | "clientId">,
) =>
	linkOptions({
		to: "/$workspace/groceries/$list/add/$card",
		params: { workspace: slug, list: listId, card: clientId },
	});

/** The details of a card on its list. */
export const groceryLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ listId, clientId }: Pick<ShownGrocery, "listId" | "clientId">,
) =>
	linkOptions({
		to: "/$workspace/groceries/$list/$card",
		params: { workspace: slug, list: listId, card: clientId },
	});
