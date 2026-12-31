import type { MessagePart } from "@tanstack/ai/client";
import { useQuery } from "convex/react";
import { Undo2, Wrench } from "lucide-react";
import { EntityBadge } from "#/components/entities/entity-badge";
import { entityTypes } from "#/components/entities/entity-types";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "#/components/ui/trace";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	chatActionIcons,
	chatActionLabels,
	chatToolLabels,
} from "#/lib/ai/tool-labels";
import type { ListedAction } from "#/lib/schemas/chat";
import { chatToolSchema } from "#/lib/schemas/chat-tool";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";

export type ToolCallPart = Extract<MessagePart, { type: "tool-call" }>;
export type ToolResultPart = Extract<MessagePart, { type: "tool-result" }>;

/** What the AI did with one tool: a line for looking up, a card for each change. */
export function ToolCall({
	runId,
	call,
	result,
	isRunning,
}: {
	runId: Id<"chatRuns">;
	call: ToolCallPart;
	/** Missing until the tool is done, or if the answer broke off before. */
	result?: ToolResultPart;
	isRunning: boolean;
}) {
	const { _id: workspaceId } = useWorkspace();
	const toolCall = { workspaceId, runId, toolCallId: call.id };
	const actions = useQuery(api.chatActions.list, result ? toolCall : "skip");
	const undo = useSave(api.chatActions.undo, { saved: m.chat_undone });

	if (!actions?.length) {
		const name = chatToolSchema.safeParse(call.name).data;
		const status =
			result?.state === "error"
				? "error"
				: isRunning && !result
					? "running"
					: undefined;
		return (
			<Trace>
				<TraceLine status={status}>
					<TraceIcon>
						<Wrench />
					</TraceIcon>
					<TraceTitle>{name ? chatToolLabels[name]() : call.name}</TraceTitle>
				</TraceLine>
			</Trace>
		);
	}
	return actions.map((action, index) => (
		<Change
			key={action._id}
			action={action}
			// One call is undone as a whole.
			onUndo={index === 0 ? () => undo.mutate(toolCall) : undefined}
			isUndoing={undo.isPending}
		/>
	));
}

function Change({
	action: { type, kind, recordId, fields, undoneAt },
	onUndo,
	isUndoing,
}: {
	action: ListedAction;
	onUndo?: () => void;
	isUndoing: boolean;
}) {
	const Icon = chatActionIcons[type];
	const { fieldLabels } = entityTypes[kind];
	const isUndone = undoneAt !== undefined;
	return (
		<Item variant="outline" size="sm">
			<ItemMedia variant="icon">
				<Icon />
			</ItemMedia>
			<ItemContent className="min-w-0">
				<ItemTitle className="max-w-full">
					{chatActionLabels[type]()}
					<EntityBadge kind={kind} id={recordId} name={m.chat_gone()} />
				</ItemTitle>
				{fields.length > 0 && (
					<ItemDescription>
						{fields.map((field) => fieldLabels[field]?.() ?? field).join(", ")}
					</ItemDescription>
				)}
			</ItemContent>
			<ItemActions>
				{isUndone ? (
					<span className="text-sm text-muted-foreground">
						{m.chat_undone()}
					</span>
				) : (
					onUndo && (
						<Button
							variant="outline"
							size="sm"
							onClick={onUndo}
							disabled={isUndoing}
						>
							<Undo2 />
							{m.chat_undo()}
						</Button>
					)
				)}
			</ItemActions>
		</Item>
	);
}
