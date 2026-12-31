import { z } from "zod";
import { amountSchema } from "./common/amount";
import { archivableSchema } from "./common/archivable";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { productItemSchema } from "./common/item";
import { searchableSchema } from "./common/searchable";
import { temperatureSchema } from "./common/temperature";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { foodText } from "./food";
import { createProductSchema, shownProductSchema } from "./product";

export const placePresetSchema = z.enum([
	"freezer",
	"freezer_drawer",
	"fridge",
	"wine_cooler",
	"cellar",
	"pantry",
]);
export type PlacePreset = z.infer<typeof placePresetSchema>;

const placeFieldsSchema = z.object({
	preset: placePresetSchema.optional(),
	/** Missing: the name of the preset, in the language of the reader. */
	name: foodText.optional(),
	temperature: temperatureSchema,
});

export const createPlaceSchema = placeFieldsSchema.refine(
	({ name, preset }) => name !== undefined || preset !== undefined,
	validationKey("required"),
);

export const storagePlaceSchema = auditableSchema
	.extend(archivableSchema.shape)
	.extend(placeFieldsSchema.shape)
	.extend({ workspaceId: idField("workspaces"), position: z.number() });

export const shownPlaceSchema = placeFieldsSchema.extend({
	_id: idField("storagePlaces"),
});
export type ShownPlace = z.infer<typeof shownPlaceSchema>;

/** What is left of a pack: a part of it, or an exact amount. */
export const leftSchema = z.union([
	z.strictObject({ share: z.number().gt(0).lt(1) }),
	amountSchema,
]);
export type Left = z.infer<typeof leftSchema>;

const day = z.iso.date();

const stockFieldsSchema = z.object({
	placeId: idField("storagePlaces"),
	/** Missing: all of it. */
	left: leftSchema.optional(),
	/** What it's in, such as "purple Ziploc". */
	containerNote: foodText.optional(),
	storedOn: day,
	openedOn: day.optional(),
	bestBefore: day.optional(),
});

/** One pack at home. Two packs are two records, because they're opened separately. */
export const stockItemSchema = searchableSchema
	.extend(stockFieldsSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		item: productItemSchema,
		finishedAt: z.number().optional(),
	});

export const MAX_PACKS = 20;

/** The product is one that exists, or a new one that is saved along with its pack. */
export const putAwaySchema = stockFieldsSchema.extend({
	product: z.union([productItemSchema, createProductSchema]),
	packs: z.number().int().min(1).max(MAX_PACKS),
});
export type PutAway = z.infer<typeof putAwaySchema>;

export const updateStockSchema = updateSchemaOf(stockFieldsSchema);

export const shownStockSchema = stockFieldsSchema.extend({
	_id: idField("stockItems"),
	finishedAt: stockItemSchema.shape.finishedAt,
	product: shownProductSchema,
	place: shownPlaceSchema,
});
export type ShownStock = z.infer<typeof shownStockSchema>;
