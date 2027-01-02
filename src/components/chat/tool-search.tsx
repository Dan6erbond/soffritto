import { Globe } from "lucide-react";
import { Source } from "#/components/ui/sources";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "#/components/ui/trace";
import { searchedFor, sourcesOf } from "#/lib/ai/searches";
import { parseJson } from "#/lib/chats";
import { m } from "#/paraglide/messages";
import type { ToolCallPart } from "./tool-call";

/** A search that the provider reported, with its own source links. */
export function ToolSearch({ call }: { call: ToolCallPart }) {
	const query = searchedFor(parseJson(call.arguments));
	const sources = sourcesOf(call.metadata);
	const line = (
		<TraceLine>
			<TraceIcon>
				<Globe />
			</TraceIcon>
			<TraceTitle>
				{query ? m.chat_searched_for({ query }) : m.chat_searched()}
				{sources.length > 0 &&
					` · ${m.chat_sources({ count: sources.length })}`}
			</TraceTitle>
		</TraceLine>
	);
	if (sources.length === 0) return <Trace>{line}</Trace>;
	return (
		<Trace>
			<TraceCollapsible>
				<TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
				<TraceCollapsibleContent className="flex flex-col gap-2">
					{sources.map(({ url, title }) => (
						<Source key={url} href={url} title={title || url} />
					))}
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
