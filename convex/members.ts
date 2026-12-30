import { z } from "zod";
import { listedMemberSchema } from "#/lib/schemas/workspace";
import { workspaceQuery } from "./lib/functions";
import { listMembers } from "./lib/members";

export const list = workspaceQuery({
	args: {},
	returns: z.array(listedMemberSchema),
	handler: (ctx) => listMembers(ctx, ctx.workspace),
});
