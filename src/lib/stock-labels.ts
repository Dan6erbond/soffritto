import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { PreparationMethod } from "./schemas/product";
import type { PlacePreset, ShownPlace } from "./schemas/stock";
import type { StorageCondition } from "./stock";

export const placePresetLabels: Record<PlacePreset, () => string> = {
	freezer: m.place_freezer,
	freezer_drawer: m.place_freezer_drawer,
	fridge: m.place_fridge,
	wine_cooler: m.place_wine_cooler,
	cellar: m.place_cellar,
	pantry: m.place_pantry,
};

export const placeName = ({ name, preset }: ShownPlace) =>
	name ?? (preset ? placePresetLabels[preset]() : "");

export const conditionIcons: Record<StorageCondition, IconName> = {
	frozen: "snowflake",
	chilled: "refrigerator",
	cool: "thermometer-snowflake",
	room: "warehouse",
};

export const preparationMethodLabels: Record<PreparationMethod, () => string> =
	{
		oven: m.method_oven,
		air_fryer: m.method_air_fryer,
		pan: m.method_pan,
		microwave: m.method_microwave,
		pot: m.method_pot,
		deep_fryer: m.method_deep_fryer,
		grill: m.method_grill,
		other: m.method_other,
	};

export const preparationMethodIcons: Record<PreparationMethod, IconName> = {
	oven: "heater",
	air_fryer: "wind",
	pan: "cooking-pot",
	microwave: "microwave",
	pot: "soup",
	deep_fryer: "droplets",
	grill: "flame",
	other: "utensils",
};
