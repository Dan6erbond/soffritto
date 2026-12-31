import { subDays } from "date-fns";
import {
	attachmentTypeSchema,
	MAX_PDF_BYTES,
	MAX_PHOTO_BYTES,
	PDF,
	type UploadedFile,
} from "#/lib/schemas/file";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";

const DAYS_TO_SAVE_UPLOAD = 1;
const DAYS_TO_KEEP_REMOVED = 30;
/** How far back to look for abandoned uploads, in case the job didn't run for a while. */
const DAYS_TO_LOOK_BACK = 7;
const BATCH = 100;

const daysAgo = (days: number) => subDays(Date.now(), days).getTime();

function findByStorageId(ctx: Reader, storageId: Id<"_storage">) {
	return ctx.db
		.query("files")
		.withIndex("by_storageId", (q) => q.eq("storageId", storageId))
		.unique();
}

/** Turns a fresh upload into a file of the workspace. */
async function claimUpload(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	storageId: Id<"_storage">,
	name?: string,
) {
	const upload =
		(await ctx.db.system.get("_storage", storageId)) ?? fail("photo_invalid");
	const { data: contentType } = attachmentTypeSchema.safeParse(
		upload.contentType,
	);
	const max = contentType === PDF ? MAX_PDF_BYTES : MAX_PHOTO_BYTES;
	// Only what goes with a message has a name, and only there a PDF is welcome.
	const isWelcome = contentType !== PDF || name !== undefined;
	if (!contentType || !isWelcome || upload.size > max) fail("photo_invalid");
	if (await findByStorageId(ctx, storageId)) fail("photo_invalid");
	return ctx.db.insert("files", {
		workspaceId: workspace._id,
		storageId,
		contentType,
		size: upload.size,
		name,
	});
}

/** Turns the uploads that go with a message into files of the workspace. */
export async function saveAttachments(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	uploads: UploadedFile[],
) {
	const ids: Id<"files">[] = [];
	for (const { storageId, name } of uploads) {
		ids.push(await claimUpload(ctx, workspace, storageId, name));
	}
	return ids;
}

export const getFiles = async (ctx: Reader, ids: Id<"files">[] = []) =>
	(await Promise.all(ids.map((id) => ctx.db.get("files", id)))).filter(
		(file) => file !== null,
	);

/**
 * Turns the `photo` that someone hands in with a record into the `photoId` to store, and
 * lets go of the photo it replaces.
 */
export async function savePhoto<Values extends { photo?: Id<"_storage"> }>(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	values: Values,
	replaced?: Id<"files">,
) {
	const { photo, ...others } = values;
	// Present but undefined means that someone cleared it.
	if (!("photo" in values)) return others;
	if (replaced) {
		await ctx.db.patch("files", replaced, { removedAt: Date.now() });
	}
	const photoId = photo && (await claimUpload(ctx, workspace, photo));
	return { ...others, photoId };
}

/** Adds the address of its photo to a record. */
export async function withPhotoUrl<Row extends { photoId?: Id<"files"> }>(
	ctx: FileReader,
	row: Row,
) {
	const file = row.photoId && (await ctx.db.get("files", row.photoId));
	const photoUrl = file && (await ctx.storage.getUrl(file.storageId));
	return { ...row, photoUrl: photoUrl ?? undefined };
}

/** Deletes files that were removed long enough ago. */
export async function deleteRemovedFiles(ctx: MutationCtx) {
	const files = await ctx.db
		.query("files")
		.withIndex("by_removedAt", (q) =>
			q
				.gt("removedAt", undefined)
				.lt("removedAt", daysAgo(DAYS_TO_KEEP_REMOVED)),
		)
		.take(BATCH);
	for (const { _id, storageId } of files) {
		await ctx.storage.delete(storageId);
		await ctx.db.delete("files", _id);
	}
	if (files.length === BATCH) {
		await ctx.scheduler.runAfter(0, internal.files.deleteRemoved, {});
	}
}

/** Deletes uploads that nobody saved with a record. */
export async function deleteAbandonedUploads(
	ctx: MutationCtx,
	after = daysAgo(DAYS_TO_LOOK_BACK),
) {
	const uploads = await ctx.db.system
		.query("_storage")
		.withIndex("by_creation_time", (q) =>
			q
				.gt("_creationTime", after)
				.lt("_creationTime", daysAgo(DAYS_TO_SAVE_UPLOAD)),
		)
		.take(BATCH);
	for (const { _id } of uploads) {
		if (!(await findByStorageId(ctx, _id))) await ctx.storage.delete(_id);
	}
	const last = uploads[BATCH - 1];
	if (last) {
		await ctx.scheduler.runAfter(0, internal.files.deleteAbandoned, {
			after: last._creationTime,
		});
	}
}
