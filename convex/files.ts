import { z } from "zod";
import { deleteAbandonedUploads, deleteRemovedFiles } from "./lib/files";
import { internalMutation, workspaceMutation } from "./lib/functions";

/** Where a member's browser may upload one file. The address works for an hour. */
export const createUploadUrl = workspaceMutation({
	args: {},
	returns: z.string(),
	handler: (ctx) => ctx.storage.generateUploadUrl(),
});

export const deleteRemoved = internalMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await deleteRemovedFiles(ctx);
		return null;
	},
});

export const deleteAbandoned = internalMutation({
	args: { after: z.number().optional() },
	returns: z.null(),
	handler: async (ctx, { after }) => {
		await deleteAbandonedUploads(ctx, after);
		return null;
	},
});
