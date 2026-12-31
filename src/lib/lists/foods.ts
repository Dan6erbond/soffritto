import type { ListedFood } from "#/lib/schemas/food-data";
import { createListConfig } from "./list-config";

export const foodList = createListConfig<ListedFood>()({
	columns: {
		name: {},
		category: { variant: "select", enableSorting: false },
		kcal: {
			variant: "number",
			enableSorting: false,
			accessorFn: ({ nutrition }) => nutrition?.kcal,
		},
		protein: {
			variant: "number",
			enableSorting: false,
			accessorFn: ({ nutrition }) => nutrition?.protein,
		},
		fat: {
			variant: "number",
			enableSorting: false,
			accessorFn: ({ nutrition }) => nutrition?.fat,
		},
		carbs: {
			variant: "number",
			enableSorting: false,
			accessorFn: ({ nutrition }) => nutrition?.carbs,
		},
		source: { variant: "select", enableSorting: false },
		updatedAt: { sortDescFirst: true },
	},
	defaultSorting: [{ id: "name", desc: false }],
	searchable: true,
});
