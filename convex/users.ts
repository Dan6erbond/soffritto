import { currentUserSchema } from "#/lib/schemas/user";
import { authedQuery } from "./lib/functions";

export const me = authedQuery({
	args: {},
	returns: currentUserSchema,
	handler: async (ctx) => ctx.user,
});
