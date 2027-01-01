import { toolDefinition } from "@tanstack/ai";
import { askUserSchema } from "#/lib/schemas/chat-tool";

/** Has no code that runs, so the answer pauses until someone has replied. */
export const askUser = toolDefinition({
	name: "ask_user",
	description:
		"Ask people a question, with choices that they can tap. Use it when a request could mean several things and a wrong guess matters. Don't ask what another tool can look up. Call it alone.",
	inputSchema: askUserSchema.meta({
		$defs: {},
	} as never) as typeof askUserSchema,
});
