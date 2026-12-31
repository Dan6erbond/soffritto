import { z } from "zod";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { validationKey } from "./common/validation";

/** SVG isn't one of them, because it can carry scripts. */
export const photoTypeSchema = z.enum([
	"image/jpeg",
	"image/png",
	"image/webp",
]);

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** An uploaded file. Records point to it by its id, never to the storage. */
export const fileSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	storageId: idField("_storage"),
	contentType: photoTypeSchema,
	size: z.number().max(MAX_PHOTO_BYTES),
	/** Set when its record lets go of it. A daily job deletes it later. */
	removedAt: z.number().optional(),
});

/** What someone hands in to save a photo with a record: a fresh upload. */
export const uploadedPhotoSchema = idField("_storage");

/** For the schema of a form only: what `PhotoField` edits. */
export const photoInput = z
	.codec(
		z
			.object({
				/** Of the photo that is saved already. */
				url: z.string().optional(),
				storageId: z.string().optional(),
				isUploading: z.boolean().optional(),
			})
			.refine(
				({ isUploading }) => !isUploading,
				validationKey("photo_uploading"),
			),
		uploadedPhotoSchema.optional(),
		{
			decode: ({ storageId }) => storageId,
			encode: (storageId) => ({ storageId }),
		},
	)
	.optional();
export type PhotoInput = z.input<typeof photoInput>;
