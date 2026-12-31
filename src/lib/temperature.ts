import type { MeasureRegion } from "./schemas/common/amount";
import type {
	Temperature,
	TemperatureUnit,
} from "./schemas/common/temperature";

export const temperatureUnitOf = (region: MeasureRegion): TemperatureUnit =>
	region === "us" ? "fahrenheit" : "celsius";

export function convertTemperature(
	{ value, unit }: Temperature,
	to: TemperatureUnit,
): Temperature {
	if (unit === to) return { value, unit };
	return {
		value: to === "celsius" ? ((value - 32) * 5) / 9 : (value * 9) / 5 + 32,
		unit: to,
	};
}
