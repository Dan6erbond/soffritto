import type { MessagePart } from "@tanstack/ai/client";
import { useQuery } from "convex/react";
import { Undo2, Wrench } from "lucide-react";
import { z } from "zod";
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
import {
	Trace,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "#/components/ui/trace";
import { useReply } from "#/hooks/use-reply";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	chatActionIcons,
	chatActionLabels,
	chatToolLabels,
	notRunLabels,
} from "#/lib/ai/tool-labels";
import { toolSubjects } from "#/lib/ai/tool-subjects";
import { parseJson } from "#/lib/chats";
import { type ListedAction, notRunSchema } from "#/lib/schemas/chat";
import { askUserSchema, chatToolSchema } from "#/lib/schemas/chat-tool";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { ToolApproval } from "./tool-approval";
import { ToolQuestion } from "./tool-question";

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
	const state = useQuery(
		api.chatRuns.callState,
		result || isRunning ? "skip" : toolCall,
	);
	const replying = useReply({ runId, toolCallId: call.id });

	const name = chatToolSchema.safeParse(call.name).data;
	const title = name ? chatToolLabels[name]() : call.name;
	const question = askUserSchema.safeParse(parseJson(call.arguments)).data;
	if (name === "ask_user" && question) {
		const { data } = z
			.object({ answer: z.string() })
			.safeParse(parseJson(result?.content));
		return (
			<ToolQuestion
				{...replying}
				question={question}
				answer={data?.answer}
				isOpen={state === "open"}
			/>
		);
	}
	const subjects = name && toolSubjects[name];
	if (state === "open" && subjects) {
		return (
			<ToolApproval
				{...replying}
				title={title}
				subjects={subjects(parseJson(call.arguments))}
			/>
		);
	}
	if (!actions?.length) {
		const status =
			result?.state === "error"
				? "error"
				: state === "approved" || (isRunning && !result)
					? "running"
					: undefined;
		const why = notRunSchema.safeParse(parseJson(result?.content)).data?.notRun;
		return (
			<Trace>
				<TraceLine status={status}>
					<TraceIcon>
						<Wrench />
					</TraceIcon>
					<TraceTitle>{title}</TraceTitle>
					{why && <TraceDescription>{notRunLabels[why]()}</TraceDescription>}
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
