import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import { listedTagSchema, tagNameSchema } from "#/lib/schemas/tag";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import { listTags, renameTag } from "./lib/tags";

export const list = workspaceQuery({
	args: {},
	returns: z.array(listedTagSchema),
	handler: (ctx) => listTags(ctx, ctx.workspace),
});

export const rename = workspaceMutation({
	args: { tagId: idField("tags"), name: tagNameSchema },
	returns: z.null(),
	handler: async (ctx, { tagId, name }) => {
		await renameTag(ctx, ctx.workspace, tagId, name);
		return null;
	},
});
