import type { IngredientRow } from "#/lib/schemas/ingredient";
import { createListConfig } from "./list-config";

export const ingredientList = createListConfig<IngredientRow>()({
	columns: {
		name: {},
		created: { accessorFn: (row) => row._creationTime, sortDescFirst: true },
		updated: { accessorFn: (row) => row.updatedAt, sortDescFirst: true },
		category: { variant: "select", enableSorting: false },
		withoutNutrition: {
			accessorFn: (row) => row.nutrition === undefined,
			variant: "boolean",
			enableSorting: false,
		},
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
