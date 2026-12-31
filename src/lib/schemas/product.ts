import { z } from "zod";
import { amountSchema } from "./common/amount";
import { archivableSchema } from "./common/archivable";
import { idField } from "./common/id";
import { searchableSchema } from "./common/searchable";
import { temperatureSchema } from "./common/temperature";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { uploadedPhotoSchema } from "./file";
import { foodText } from "./food";

export const preparationMethodSchema = z.enum([
	"oven",
	"air_fryer",
	"pan",
	"microwave",
	"pot",
	"deep_fryer",
	"grill",
	"other",
]);
export type PreparationMethod = z.infer<typeof preparationMethodSchema>;

const minutes = z
	.number()
	.positive(validationKey("minutes_invalid"))
	.max(1440, validationKey("minutes_invalid"));

/** One of the ways to prepare it that the box names. */
export const preparationSchema = z.strictObject({
	id: z.string().min(1),
	method: preparationMethodSchema,
	temperature: temperatureSchema.optional(),
	minutes: z
		.strictObject({ from: minutes, to: minutes.optional() })
		.refine(
			({ from, to }) => to === undefined || to >= from,
			validationKey("minutes_invalid"),
		)
		.optional(),
	note: z
		.string()
		.trim()
		.min(1)
		.max(200, validationKey("text_too_long"))
		.optional(),
});
export type Preparation = z.infer<typeof preparationSchema>;

const productFieldsSchema = z.object({
	/** As printed, so it isn't translated. */
	name: foodText,
	brand: foodText.optional(),
	packSize: amountSchema.optional(),
	preparations: z.array(preparationSchema).max(10),
});

export const createProductSchema = productFieldsSchema.extend({
	photo: uploadedPhotoSchema.optional(),
});
export type EnteredProduct = z.infer<typeof createProductSchema>;
export const updateProductSchema = updateSchemaOf(createProductSchema);

export const productSchema = searchableSchema
	.extend(productFieldsSchema.shape)
	.extend(archivableSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		photoId: idField("files").optional(),
	});

export const shownProductSchema = productFieldsSchema.extend({
	_id: idField("products"),
	archivedAt: productSchema.shape.archivedAt,
	photoUrl: z.string().optional(),
});
export type ShownProduct = z.infer<typeof shownProductSchema>;
