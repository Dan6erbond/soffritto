import { mapValues } from "es-toolkit";
import type { IconName } from "lucide-react/dynamic";
import type { FoodSource } from "./schemas/food-data";

interface FoodSourceInfo {
	/** A proper name, the same in every language. */
	name: string;
	icon: IconName;
	link: string;
	/** What the source's terms ask us to show. */
	licences: { covers: "database" | "contents"; name: string; link: string }[];
}

/**
 * Every source of foods. A new one is an entry here, in `foodSourceSchema`, and an
 * adapter in `convex/lib/food_sources/`.
 */
export const foodSources: Record<FoodSource, FoodSourceInfo> = {
	tandoor: {
		name: "Open Tandoor Data",
		icon: "database",
		link: "https://github.com/TandoorRecipes/open-tandoor-data",
		licences: [
			{
				covers: "database",
				name: "ODbL 1.0",
				link: "https://opendatacommons.org/licenses/odbl/1-0/",
			},
			{
				covers: "contents",
				name: "DbCL 1.0",
				link: "https://opendatacommons.org/licenses/dbcl/1-0/",
			},
		],
	},
};

export const foodSourceLabels = mapValues(
	foodSources,
	({ name }) =>
		() =>
			name,
);
export const foodSourceIcons = mapValues(foodSources, ({ icon }) => icon);
