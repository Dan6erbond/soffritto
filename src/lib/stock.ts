import type { Temperature } from "./schemas/common/temperature";
import type { PlacePreset } from "./schemas/stock";
import { convertTemperature } from "./temperature";

const celsius = (value: number): Temperature => ({ value, unit: "celsius" });

export const presetTemperatures: Record<PlacePreset, Temperature> = {
	freezer: celsius(-18),
	freezer_drawer: celsius(-20),
	fridge: celsius(5),
	wine_cooler: celsius(12),
	cellar: celsius(14),
	pantry: celsius(20),
};

export const startingPlaces: PlacePreset[] = ["freezer", "fridge", "pantry"];

export type StorageCondition = "frozen" | "chilled" | "cool" | "room";

/** How food keeps in a place, which follows from its temperature. */
export function conditionOf(temperature: Temperature): StorageCondition {
	const { value } = convertTemperature(temperature, "celsius");
	if (value <= -6) return "frozen";
	if (value <= 8) return "chilled";
	return value <= 16 ? "cool" : "room";
}
