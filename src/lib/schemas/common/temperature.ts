import { z } from "zod";

export const temperatureUnitSchema = z.enum(["celsius", "fahrenheit"]);
export type TemperatureUnit = z.infer<typeof temperatureUnitSchema>;

/** As someone entered it. Convert it only to show it. */
export const temperatureSchema = z.strictObject({
	value: z.number().min(-100).max(1000),
	unit: temperatureUnitSchema,
});
export type Temperature = z.infer<typeof temperatureSchema>;
