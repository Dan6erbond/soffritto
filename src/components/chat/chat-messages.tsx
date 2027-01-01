import type { UIMessage } from "@tanstack/ai/client";
import { ChevronRight, CircleAlert, ScrollText } from "lucide-react";
import { CopyButton } from "#/components/copy-button";
import { errorTexts } from "#/components/error-text";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Button } from "#/components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "#/components/ui/collapsible";
import { Marker, MarkerContent, MarkerIcon } from "#/components/ui/marker";
import {
	Message,
	MessageContent,
	MessageHeader,
} from "#/components/ui/message";
import { MessageScrollerItem } from "#/components/ui/message-scroller";
import { Trace, TraceLine, TraceTitle } from "#/components/ui/trace";
import { type ChatEntry, useRunningAnswer } from "#/hooks/use-chat";
import { useFormatTime } from "#/hooks/use-format-date";
import { runState } from "#/lib/chats";
import { withoutMentionLinks } from "#/lib/mentions";
import type { ListedMessage, ListedRun } from "#/lib/schemas/chat";
import { m } from "#/paraglide/messages";
import { AnswerSources } from "./answer-sources";
import { SentFiles } from "./attachments";
import { Markdown } from "./markdown";
import { MentionedText } from "./mentioned-text";
import { MessageParts } from "./message-parts";

const textOf = (messages: UIMessage[]) =>
	messages
		.flatMap(({ parts }) => parts)
		.map((part) => (part.type === "text" ? part.content : ""))
		.filter(Boolean)
		.join("\n\n");

type AnswerEntry = Extract<ChatEntry, { type: "answer" }>;

export function ChatMessages({
	entries,
	onRetry,
}: {
	entries: ChatEntry[];
	onRetry: (text?: string) => void;
}) {
	return entries.map((entry, index) => (
		<MessageScrollerItem
			key={entry.id}
			messageId={entry.id}
			scrollAnchor={entry.type === "question"}
			className="space-y-4"
		>
			{entry.type === "question" ? (
				<Question
					author={entry.author.username}
					sentAt={entry.sentAt}
					files={entry.files}
					text={textOf([entry.message])}
				/>
			) : (
				<>
					{entry.run.summary && <Shortened summary={entry.run.summary} />}
					<Answer entry={entry} />
					{index === entries.length - 1 && (
						<EndedEarly entry={entry} onRetry={onRetry} />
					)}
				</>
			)}
		</MessageScrollerItem>
	));
}

function SentAt({ moment }: { moment: number }) {
	const formatTime = useFormatTime();
	return (
		<time
			dateTime={new Date(moment).toISOString()}
			className="text-xs font-normal text-muted-foreground"
		>
			{formatTime(moment)}
		</time>
	);
}

function Question({
	author,
	sentAt,
	files,
	text,
}: {
	author: string;
	sentAt: number;
	files: ListedMessage["files"];
	text: string;
}) {
	return (
		<Message align="end">
			<MessageContent>
				<MessageHeader className="gap-2">
					{author}
					<SentAt moment={sentAt} />
				</MessageHeader>
				{files && files.length > 0 && <SentFiles files={files} />}
				<Bubble align="end" variant="secondary">
					<BubbleContent className="whitespace-pre-wrap">
						<MentionedText text={text} />
					</BubbleContent>
				</Bubble>
			</MessageContent>
		</Message>
	);
}

function Answer({ entry: { run, messages } }: { entry: AnswerEntry }) {
	if (messages.length === 0) return <RunningAnswer run={run} />;
	const text = textOf(messages);
	return (
		<Message>
			<MessageContent>
				{messages.map(({ id, parts }) => (
					<MessageParts key={id} runId={run._id} parts={parts} />
				))}
				<AnswerSources messages={messages} />
				{text && (
					<div className="-ms-2 flex items-center gap-1">
						<CopyButton
							variant="ghost"
							size="sm"
							aria-label={m.chat_copy()}
							text={withoutMentionLinks(text)}
						/>
						{run.finishedAt !== undefined && <SentAt moment={run.finishedAt} />}
					</div>
				)}
			</MessageContent>
		</Message>
	);
}

function RunningAnswer({ run }: { run: ListedRun }) {
	const messages = useRunningAnswer(run).filter(
		({ parts }) => parts.length > 0,
	);
	const isRunning = runState(run) === "running";
	if (messages.length === 0) {
		return (
			isRunning && (
				<Trace>
					<TraceLine status="running">
						<TraceTitle>{m.chat_thinking()}</TraceTitle>
					</TraceLine>
				</Trace>
			)
		);
	}
	return (
		<Message>
			<MessageContent>
				{messages.map(({ id, parts }, index) => (
					<MessageParts
						key={id}
						runId={run._id}
						parts={parts}
						isWriting={isRunning && index === messages.length - 1}
					/>
				))}
			</MessageContent>
		</Message>
	);
}

/** Says why an answer isn't whole, and goes on with it. */
function EndedEarly({
	entry: { run, messages },
	onRetry,
}: {
	entry: AnswerEntry;
	onRetry: (text?: string) => void;
}) {
	const state = runState(run);
	if (state === "running" || state === "done") return null;
	const hasText = messages.length > 0;
	return (
		<Marker role="status">
			<MarkerIcon>
				<CircleAlert />
			</MarkerIcon>
			<MarkerContent>
				{run.error ? errorTexts[run.error]() : m.chat_stopped()}
			</MarkerContent>
			<Button
				variant="outline"
				size="sm"
				onClick={() => onRetry(hasText ? m.chat_continue_message() : undefined)}
			>
				{hasText ? m.chat_continue() : m.chat_retry()}
			</Button>
		</Marker>
	);
}

/** Where the AI got a summary instead of what was said before. */
function Shortened({ summary }: { summary: string }) {
	return (
		<Collapsible className="group/shortened">
			<Marker variant="separator" render={<CollapsibleTrigger />}>
				<MarkerIcon>
					<ScrollText />
				</MarkerIcon>
				<MarkerContent>{m.chat_shortened()}</MarkerContent>
				<ChevronRight
					aria-hidden
					className="shrink-0 transition-transform group-data-open/shortened:rotate-90"
				/>
			</Marker>
			<CollapsibleContent className="mt-3 rounded-lg bg-muted p-3">
				<Markdown isWriting={false}>{summary}</Markdown>
			</CollapsibleContent>
		</Collapsible>
	);
}
