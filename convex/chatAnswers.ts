import { z } from "zod";
import { chatRunIdSchema, readerSchema } from "#/lib/schemas/chat";
import { answerChat } from "./lib/ai/agent";
import { workspaceAction } from "./lib/functions";

/**
 * Writes the answer to a message that was just sent. Runs until the AI is done. Alone in
 * its file, because each function loads its whole file, and the SDKs of the AI are large.
 */
export const write = workspaceAction({
	args: chatRunIdSchema.extend(readerSchema.shape),
	returns: z.null(),
	handler: async (ctx, args) => {
		await answerChat(ctx, args);
		return null;
	},
});
