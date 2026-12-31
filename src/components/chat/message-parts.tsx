import type { MessagePart } from "@tanstack/ai/client";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceLine,
	TraceTitle,
} from "#/components/ui/trace";
import { m } from "#/paraglide/messages";
import { Markdown } from "./markdown";

/** Shows what the AI wrote, from the parts of a message of TanStack AI. */
export function MessageParts({
	parts,
	isWriting = false,
}: {
	parts: MessagePart[];
	isWriting?: boolean;
}) {
	return parts.map((part, index) => {
		const isOpen = isWriting && index === parts.length - 1;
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
				<TraceCollapsibleContent className="whitespace-pre-wrap">
					{text}
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
