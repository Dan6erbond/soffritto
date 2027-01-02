import { subDays } from "date-fns";
import { compact, difference } from "es-toolkit";
import {
	type AttachedFile,
	fileTypeSchema,
	MAX_FILE_BYTES,
	MAX_PHOTO_BYTES,
	PDF,
	photoTypeSchema,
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

const photos = {
	types: photoTypeSchema,
	maxBytes: MAX_PHOTO_BYTES,
	error: "photo_invalid",
} as const;
const anyFiles = {
	types: fileTypeSchema,
	maxBytes: MAX_FILE_BYTES,
	error: "file_invalid",
} as const;

const chatFiles = {
	types: fileTypeSchema,
	maxBytes: (contentType: string) =>
		contentType === PDF ? MAX_FILE_BYTES : MAX_PHOTO_BYTES,
	error: "photo_invalid",
} as const;

/** Turns a fresh upload into a file of the workspace. */
async function claimUpload(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ storageId, name }: { storageId: Id<"_storage">; name?: string },
	{
		types,
		maxBytes,
		error,
	}: typeof photos | typeof anyFiles | typeof chatFiles,
) {
	const upload =
		(await ctx.db.system.get("_storage", storageId)) ?? fail(error);
	const { data: contentType } = types.safeParse(upload.contentType);
	if (!contentType) fail(error);
	const limit = typeof maxBytes === "number" ? maxBytes : maxBytes(contentType);
	if (upload.size > limit) fail(error);
	if (await findByStorageId(ctx, storageId)) fail(error);
	return ctx.db.insert("files", {
		workspaceId: workspace._id,
		storageId,
		contentType,
		size: upload.size,
		name,
	});
}

async function letGo(ctx: Writer, ids: Id<"files">[]) {
	for (const id of ids) {
		await ctx.db.patch("files", id, { removedAt: Date.now() });
	}
}

/** Turns the uploads that go with a message into files of the workspace. */
export async function saveAttachments(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	uploads: UploadedFile[],
) {
	const ids: Id<"files">[] = [];
	for (const { storageId, name } of uploads) {
		ids.push(await claimUpload(ctx, workspace, { storageId, name }, chatFiles));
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
	if (replaced) await letGo(ctx, [replaced]);
	const photoId =
		photo && (await claimUpload(ctx, workspace, { storageId: photo }, photos));
	return { ...others, photoId };
}

/**
 * Turns the list of files that someone hands in with a record into the ids to store, and
 * lets go of those that are no longer in it. `current` is what the record has. `allowed`
 * are existing files from another record (such as an import) that may be taken over.
 */
export async function saveFiles(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	files: AttachedFile[],
	current: Id<"files">[] = [],
	allowed: Id<"files">[] = [],
) {
	const saved: Id<"files">[] = [];
	for (const file of files) {
		if ("storageId" in file) {
			saved.push(await claimUpload(ctx, workspace, file, anyFiles));
			// Someone else may have removed it in the meantime.
		} else if (current.includes(file.fileId) || allowed.includes(file.fileId)) {
			saved.push(file.fileId);
		}
	}
	await letGo(ctx, difference(current, saved));
	return saved.length > 0 ? saved : undefined;
}

/** Brings back the files of an old version, except for those that were deleted since then. */
export async function restoreFiles(
	ctx: Writer,
	wanted: Id<"files">[] = [],
	current: Id<"files">[] = [],
) {
	const found = await Promise.all(wanted.map((id) => ctx.db.get("files", id)));
	const restored = compact(found).map(({ _id }) => _id);
	await letGo(ctx, difference(current, restored));
	for (const id of difference(restored, current)) {
		await ctx.db.patch("files", id, { removedAt: undefined });
	}
	return restored.length > 0 ? restored : undefined;
}

/** What people see of the files of a record. */
export async function showFiles(ctx: FileReader, ids: Id<"files">[] = []) {
	const files = await Promise.all(
		ids.map(async (id) => {
			const file = await ctx.db.get("files", id);
			const url = file && (await ctx.storage.getUrl(file.storageId));
			const { contentType, name = "" } = file ?? {};
			return url && contentType && { _id: id, contentType, name, url };
		}),
	);
	return compact(files);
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
	if (current) await letGo(ctx, [current]);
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
