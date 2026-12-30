import { publicUserSchema } from "#/lib/schemas/user";
import { authedQuery } from "./lib/functions";

export const me = authedQuery({
	args: {},
	returns: publicUserSchema,
	handler: async (ctx) => ctx.user,
});
