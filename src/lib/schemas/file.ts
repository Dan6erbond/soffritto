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

export const isPhotoType = (type: string) =>
	photoTypeSchema.safeParse(type).success;

/** What people can attach to a record, besides its photo. */
export const fileTypeSchema = z.enum([
	...photoTypeSchema.options,
	"application/pdf",
]);

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Before it is made smaller. Larger ones take a phone too long. */
export const MAX_ORIGINAL_PHOTO_BYTES = 30 * 1024 * 1024;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const fileNameSchema = z.string().min(1).max(255);

export const PDF = "application/pdf";
export const attachmentTypeSchema = fileTypeSchema;
export type AttachmentType = z.infer<typeof attachmentTypeSchema>;
export const MAX_ATTACHMENTS = 10;

/** An uploaded file. Records point to it by its id, never to the storage. */
export const fileSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	storageId: idField("_storage"),
	contentType: fileTypeSchema,
	size: z.number().max(MAX_FILE_BYTES),
	/** What it was called on someone's device. A photo of a record has none. */
	name: fileNameSchema.optional(),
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

/** What someone hands in for a list of files: those that stay, and fresh uploads. */
export const attachedFilesSchema = z
	.array(
		z.union([
			z.strictObject({ fileId: idField("files") }),
			z.strictObject({ storageId: idField("_storage"), name: fileNameSchema }),
		]),
	)
	.max(10, validationKey("too_many_files"));
export type AttachedFile = z.infer<typeof attachedFilesSchema>[number];

/** A file for those who may see its record. */
export const shownFileSchema = fileSchema
	.pick({ contentType: true })
	.extend({ _id: idField("files"), name: fileNameSchema, url: z.string() });
export type ShownFile = z.infer<typeof shownFileSchema>;

/** For the schema of a form only: what `FilesField` edits. */
export const filesInput = z
	.codec(
		z.array(
			z
				.object({
					/** Tells the entries apart while they upload. */
					key: z.string(),
					fileId: z.string().optional(),
					storageId: z.string().optional(),
					name: z.string(),
					contentType: z.string(),
					/** To show it. Missing until it's uploaded. */
					url: z.string().optional(),
				})
				.refine(
					({ fileId, storageId }) => fileId ?? storageId,
					validationKey("file_uploading"),
				),
		),
		attachedFilesSchema.optional(),
		{
			decode: (files) =>
				files.length === 0
					? undefined
					: files.map(({ fileId, storageId = "", name }) =>
							fileId ? { fileId } : { storageId, name },
						),
			// An id alone can't be shown, so `filesInputOf` fills the form.
			encode: () => [],
		},
	)
	.optional();
export type FilesInput = NonNullable<z.input<typeof filesInput>>;

export const filesInputOf = (files: ShownFile[]): FilesInput =>
	files.map(({ _id, ...file }) => ({ ...file, key: _id, fileId: _id }));
