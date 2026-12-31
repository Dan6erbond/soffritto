import type { UIMessage } from "@tanstack/ai/client";
import { uniqBy } from "es-toolkit";
import { ChevronDown } from "lucide-react";
import {
	Source,
	Sources,
	SourcesContent,
	SourcesTrigger,
} from "#/components/ui/sources";
import { sourcesOf } from "#/lib/ai/searches";
import { isRunByProvider } from "#/lib/chats";
import { m } from "#/paraglide/messages";

/** The pages that all searches of one answer found, whichever provider ran them. */
export function AnswerSources({ messages }: { messages: UIMessage[] }) {
	const sources = uniqBy(
		messages
			.flatMap(({ parts }) => parts)
			.flatMap((part) =>
				part.type === "tool-call" && isRunByProvider(part)
					? sourcesOf(part.metadata)
					: [],
			),
		({ url }) => url,
	);
	if (sources.length === 0) return null;
	return (
		<Sources className="mb-0">
			<SourcesTrigger count={sources.length}>
				{m.chat_sources({ count: sources.length })}
				<ChevronDown className="size-4" />
			</SourcesTrigger>
			<SourcesContent>
				{sources.map(({ url, title }) => (
					<Source key={url} href={url} title={title || url} />
				))}
			</SourcesContent>
		</Sources>
	);
}
