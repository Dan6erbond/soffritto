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
/** Larger photos take a phone too long to shrink. */
export const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export const PDF = "application/pdf";

/** What people can attach to a message. */
export const attachmentTypeSchema = z.enum([...photoTypeSchema.options, PDF]);
export type AttachmentType = z.infer<typeof attachmentTypeSchema>;

export const MAX_ATTACHMENTS = 10;

/** An uploaded file. Records point to it by its id, never to the storage. */
export const fileSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	storageId: idField("_storage"),
	contentType: attachmentTypeSchema,
	size: z.number().max(MAX_PDF_BYTES),
	/** Only of a file whose name people see. */
	name: z.string().max(200).optional(),
	/** Set when its record lets go of it. A daily job deletes it later. */
	removedAt: z.number().optional(),
});

/** What someone hands in to save a photo with a record: a fresh upload. */
export const uploadedPhotoSchema = idField("_storage");

/** A fresh upload that goes with a message. */
export const uploadedFileSchema = z.object({
	storageId: uploadedPhotoSchema,
	name: z.string().min(1).max(200),
});
export type UploadedFile = z.infer<typeof uploadedFileSchema>;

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
