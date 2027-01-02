import type { LinkProps } from "@tanstack/react-router";
import { Carrot, CookingPot, type LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import { IngredientPreview } from "#/components/ingredients/ingredient-preview";
import { RecipePreview } from "#/components/recipes/recipe-preview";
import { useFoodTemplates } from "#/hooks/use-food-templates";
import { useIngredientPreview } from "#/hooks/use-ingredient";
import { useRecipePreview } from "#/hooks/use-recipe";
import type { OfferQuery } from "#/hooks/use-record-search";
import { ingredientFieldLabels } from "#/lib/ingredient-labels";
import { ingredientLink, recipeLink } from "#/lib/links";
import { recipeFieldLabels } from "#/lib/recipe-labels";
import type { Language } from "#/lib/schemas/common/localized";
import type { Entity, EntityKind } from "#/lib/schemas/entity";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";

/** Records that others share. Picking one adds a copy of it to the workspace. */
export interface EntityTemplates {
	title: string;
	found: Entity[];
	isSearching: boolean;
	/** Returns the id of the new record. */
	add: (id: string) => Promise<string>;
}

interface EntityType {
	icon: LucideIcon;
	link: (workspace: MemberWorkspace, id: string) => LinkProps;
	/** The record, live. Undefined while it loads or without an id, null if it's gone. */
	useEntity: (id: string | undefined) => Entity | null | undefined;
	/** Finds records by name, best match first. Without a text, the first ones by name. */
	search: OfferQuery<
		{ workspaceId: MemberWorkspace["_id"]; language: Language },
		Entity
	>;
	useTemplates: (typed: string) => EntityTemplates;
	/** What people call its fields, to say what has changed. */
	fieldLabels: Partial<Record<string, () => string>>;
	/** A few facts about the record, without its name. */
	Preview: ComponentType<{ id: string }>;
}

const noTemplates: EntityTemplates = {
	title: "",
	found: [],
	isSearching: false,
	add: () => Promise.reject(new Error("There are no templates.")),
};

/** One entry per kind of record. Badges, mentions and `EntityField` read only this. */
export const entityTypes: Record<EntityKind, EntityType> = {
	recipe: {
		icon: CookingPot,
		link: (workspace, id) => recipeLink(workspace, { _id: id as never }),
		useEntity: useRecipePreview,
		search: api.recipes.search,
		useTemplates: () => noTemplates,
		fieldLabels: recipeFieldLabels,
		Preview: RecipePreview,
	},
	ingredient: {
		icon: Carrot,
		link: (workspace, id) =>
			// An id from a text can be anything. The page of the record checks it.
			ingredientLink(workspace, { _id: id as never }),
		useEntity: useIngredientPreview,
		search: api.ingredients.search,
		useTemplates: useFoodTemplates,
		fieldLabels: ingredientFieldLabels,
		Preview: IngredientPreview,
	},
};
