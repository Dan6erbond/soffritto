import { z } from "zod";
import { unauthenticatedQuery } from "./lib/functions";
import * as instance from "./lib/instance";

export const isSetUp = unauthenticatedQuery({
	args: {},
	returns: z.boolean(),
	handler: (ctx) => instance.isSetUp(ctx),
});
