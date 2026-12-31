import { useConvexAction } from "@convex-dev/react-query";
import type { CallReply } from "#/lib/schemas/chat";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

/** Replies to a tool that asked something, and has the answer go on. */
export function useReply(call: { runId: Id<"chatRuns">; toolCallId: string }) {
	const { _id: workspaceId } = useWorkspace();
	const save = useSave(api.chatRuns.reply);
	const answer = useConvexAction(api.chatAnswers.write);
	return {
		isReplying: save.isPending || save.isSuccess,
		reply: (reply: CallReply) =>
			save.mutate(
				{ workspaceId, ...call, reply },
				{
					onSuccess: (runId) => {
						if (!runId) return;
						answer({ workspaceId, runId }).catch(() => {
							// The chat itself says what went wrong, to everyone who reads it.
						});
					},
				},
			),
	};
}
