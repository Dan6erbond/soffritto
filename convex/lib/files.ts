import { subDays } from "date-fns";
import { MAX_PHOTO_BYTES, photoTypeSchema } from "#/lib/schemas/file";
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
async function claimPhoto(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	storageId: Id<"_storage">,
) {
	const upload =
		(await ctx.db.system.get("_storage", storageId)) ?? fail("photo_invalid");
	const { data: contentType } = photoTypeSchema.safeParse(upload.contentType);
	if (!contentType || upload.size > MAX_PHOTO_BYTES) fail("photo_invalid");
	if (await findByStorageId(ctx, storageId)) fail("photo_invalid");
	return ctx.db.insert("files", {
		workspaceId: workspace._id,
		storageId,
		contentType,
		size: upload.size,
	});
}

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
	const photoId = photo && (await claimPhoto(ctx, workspace, photo));
	return { ...others, photoId };
}

/**
 * Brings back the photo of an old version. If it was deleted since then, the record keeps
 * the one it has. Returns the `photoId` to store.
 */
export async function restorePhoto(
	ctx: Writer,
	wanted: Id<"files"> | undefined,
	current: Id<"files"> | undefined,
) {
	if (wanted === current) return current;
	if (wanted && !(await ctx.db.get("files", wanted))) return current;
	if (current) {
		await ctx.db.patch("files", current, { removedAt: Date.now() });
	}
	if (wanted) await ctx.db.patch("files", wanted, { removedAt: undefined });
	return wanted;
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
