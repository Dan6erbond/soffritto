import { z } from "zod";
import { offerArgsSchema, pageOf, pickedIdsSchema } from "#/lib/lists/query";
import { idField } from "#/lib/schemas/common/id";
import { listedTagSchema, tagNameSchema } from "#/lib/schemas/tag";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import { getPickedTags, listTags, offerTags, renameTag } from "./lib/tags";

export const list = workspaceQuery({
	args: {},
	returns: z.array(listedTagSchema),
	handler: (ctx) => listTags(ctx, ctx.workspace),
});

export const search = workspaceQuery({
	args: offerArgsSchema,
	returns: pageOf(listedTagSchema),
	handler: (ctx, args) => offerTags(ctx, ctx.workspace, args),
});

export const getPicked = workspaceQuery({
	args: { ids: pickedIdsSchema },
	returns: z.array(listedTagSchema),
	handler: (ctx, { ids }) => getPickedTags(ctx, ctx.workspace, ids),
});

export const rename = workspaceMutation({
	args: { tagId: idField("tags"), name: tagNameSchema },
	returns: z.null(),
	handler: async (ctx, { tagId, name }) => {
		await renameTag(ctx, ctx.workspace, tagId, name);
		return null;
	},
});
