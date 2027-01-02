import { z } from "zod";
import { internalWorkspaceQuery } from "./lib/functions";
import { describeMentions } from "./lib/mentions";

export const describe = internalWorkspaceQuery({
	args: { text: z.string() },
	returns: z.string(),
	handler: (ctx, { text }) => describeMentions(ctx, ctx.workspace, text),
});
