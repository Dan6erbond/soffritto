import type { RecipeRow } from "#/lib/schemas/recipe";
import { createListConfig } from "./list-config";

export const recipeList = createListConfig<
	Omit<RecipeRow, "tags" | "photoUrl">
>()({
	columns: {
		name: { accessorFn: (row) => row.title },
		created: { accessorFn: (row) => row._creationTime, sortDescFirst: true },
		updated: { accessorFn: (row) => row.updatedAt, sortDescFirst: true },
		tags: {
			accessorFn: (row) => row.tagIds,
			variant: "select",
			enableSorting: false,
		},
		ingredients: {
			accessorFn: (row) => row.ingredientIds,
			variant: "select",
			enableSorting: false,
		},
		totalMinutes: { variant: "number", enableSorting: false },
		activeMinutes: { variant: "number", enableSorting: false },
		/** The list leaves archived ones out, unless a filter asks about them. */
		archived: {
			accessorFn: (row) => row.archivedAt !== undefined,
			variant: "boolean",
			enableSorting: false,
		},
	},
	defaultSorting: [{ id: "name", desc: false }],
	searchable: true,
});
