import { type ModelMessage, toolDefinition } from "@tanstack/ai";
import { dropRightWhile, takeRightWhile } from "es-toolkit";
import { isRunByProvider } from "#/lib/chats";
import { suggestReplySchema } from "#/lib/schemas/chat-tool";

const name = "suggest_reply";

/** The message box shows the text, so there's nothing to do here. */
export const suggestReply = toolDefinition({
	name,
	description:
		"Suggest what the person may want to write next. Call it once, right after the text of a finished answer and in the same turn, if there's an obvious next step.",
	inputSchema: suggestReplySchema,
}).server(() => "Shown");

/**
 * Whether the AI has written its answer and ended it with a suggestion. Another turn would
 * have it read the whole chat again, only to say nothing more.
 */
export function endsWithSuggestion(messages: readonly ModelMessage[]) {
	const turn = takeRightWhile(
		dropRightWhile([...messages], ({ role }) => role === "tool"),
		({ role }) => role === "assistant",
	);
	const calls = turn
		.flatMap(({ toolCalls = [] }) => toolCalls)
		.filter((call) => !isRunByProvider(call));
	return (
		calls.length > 0 &&
		calls.every((call) => call.function.name === name) &&
		turn.some(({ content }) => content?.length)
	);
}
