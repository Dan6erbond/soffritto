import type { MessagePart } from "@tanstack/ai/client";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceLine,
	TraceTitle,
} from "#/components/ui/trace";
import { isRunByProvider } from "#/lib/chats";
import { m } from "#/paraglide/messages";
import type { Id } from "#convex/dataModel";
import { Markdown } from "./markdown";
import { ToolCall, type ToolResultPart } from "./tool-call";
import { ToolSearch } from "./tool-search";

/** Shows what the AI wrote, from the parts of a message of TanStack AI. */
export function MessageParts({
	runId,
	parts,
	isWriting = false,
}: {
	runId: Id<"chatRuns">;
	parts: MessagePart[];
	isWriting?: boolean;
}) {
	return parts.map((part, index) => {
		const isOpen = isWriting && index === parts.length - 1;
		// The message box shows it.
		if (part.type === "tool-call" && part.name === "suggest_reply") return null;
		if (part.type === "tool-call" && isRunByProvider(part)) {
			return <ToolSearch key={part.id} call={part} />;
		}
		if (part.type === "tool-call") {
			const result = parts.find(
				(other): other is ToolResultPart =>
					other.type === "tool-result" && other.toolCallId === part.id,
			);
			return (
				<ToolCall
					key={part.id}
					runId={runId}
					call={part}
					result={result}
					isRunning={isWriting}
				/>
			);
		}
		// biome-ignore lint/suspicious/noArrayIndexKey: parts have no ids, and never change places.
		return <Part key={index} part={part} isWriting={isOpen} />;
	});
}

function Part({ part, isWriting }: { part: MessagePart; isWriting: boolean }) {
	switch (part.type) {
		case "text":
			return <Markdown isWriting={isWriting}>{part.content}</Markdown>;
		case "thinking":
			return <Thinking text={part.content} isWriting={isWriting} />;
		default:
			return null;
	}
}

function Thinking({ text, isWriting }: { text: string; isWriting: boolean }) {
	const line = (
		<TraceLine status={isWriting ? "running" : undefined}>
			<TraceTitle>
				{isWriting ? m.chat_thinking() : m.chat_thoughts()}
			</TraceTitle>
		</TraceLine>
	);
	// Some models only say that they think, not what.
	if (!text.trim()) return isWriting ? <Trace>{line}</Trace> : null;
	return (
		<Trace>
			<TraceCollapsible>
				<TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
				<TraceCollapsibleContent>
					<Markdown isWriting={isWriting}>{text}</Markdown>
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
