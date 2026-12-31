import { z } from "zod";
import { generateId } from "#/lib/id";
import { idField } from "./common/id";
import { numberInput } from "./common/number";
import type { TemperatureUnit } from "./common/temperature";
import { validationKey } from "./common/validation";
import { photoInput } from "./file";
import { foodText } from "./food";
import { preparationMethodSchema } from "./product";
import { MAX_PACKS, type PutAway } from "./stock";

const optionalText = z
	.string()
	.trim()
	.max(100, validationKey("text_too_long"))
	.transform((text) => text || undefined);

const optionalDay = z
	.string()
	.transform((day) => day || undefined)
	.pipe(z.iso.date().optional());

const preparationInput = z
	.object({
		id: z.string(),
		method: preparationMethodSchema,
		temperature: numberInput,
		from: numberInput,
		to: numberInput,
		note: optionalText,
	})
	.refine(({ from, to }) => to === undefined || (from ?? 0) <= to, {
		message: validationKey("minutes_invalid"),
		path: ["to"],
	});

/** The product and the pack together. With a `productId`, only the pack is new. */
export const putAwayFormSchema = z.object({
	productId: idField("products").optional(),
	name: foodText,
	brand: optionalText,
	photo: photoInput,
	preparations: z.array(preparationInput).max(10),
	placeId: idField("storagePlaces"),
	containerNote: optionalText,
	packs: numberInput.refine(
		(packs) =>
			packs === undefined ||
			(Number.isInteger(packs) && packs > 0 && packs <= MAX_PACKS),
		validationKey("number_invalid"),
	),
	storedOn: z.iso.date(validationKey("required")),
	openedOn: optionalDay,
	bestBefore: optionalDay,
});
export type PutAwayInput = z.input<typeof putAwayFormSchema>;

export const newPreparation = (): PutAwayInput["preparations"][number] => ({
	id: generateId(),
	method: "oven",
	temperature: "",
	from: "",
	to: "",
	note: "",
});

/** What the form hands in. Temperatures are typed in the unit of the workspace. */
export function putAwayOf(
	{
		productId,
		name,
		brand,
		photo,
		preparations,
		packs = 1,
		...pack
	}: z.output<typeof putAwayFormSchema>,
	unit: TemperatureUnit,
): PutAway {
	return {
		...pack,
		packs,
		product: productId
			? { productId }
			: {
					name,
					brand,
					photo,
					preparations: preparations.map(
						({ id, method, temperature, from, to, note }) => ({
							id,
							method,
							temperature:
								temperature === undefined
									? undefined
									: { value: temperature, unit },
							minutes: from === undefined ? undefined : { from, to },
							note,
						}),
					),
				},
	};
}
