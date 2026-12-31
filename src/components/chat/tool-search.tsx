import { Globe } from "lucide-react";
import { ExternalLink } from "#/components/external-link";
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

/** A search of the web that the provider ran, with what it found. */
export function ToolSearch({ call }: { call: ToolCallPart }) {
	const sources = sourcesOf(call.metadata);
	const query = searchedFor(parseJson(call.arguments));
	const line = (
		<TraceLine>
			<TraceIcon>
				<Globe />
			</TraceIcon>
			<TraceTitle>
				{query ? m.chat_searched_for({ query }) : m.chat_searched()}
			</TraceTitle>
		</TraceLine>
	);
	if (sources.length === 0) return <Trace>{line}</Trace>;
	return (
		<Trace>
			<TraceCollapsible defaultOpen={sources.length <= 5}>
				<TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
				<TraceCollapsibleContent>
					<ul aria-label={m.chat_sources()} className="space-y-1 text-sm">
						{sources.map(({ url, title }) => (
							<li key={url} className="flex min-w-0 gap-2">
								<span className="min-w-0 truncate">
									<ExternalLink href={url}>{title || url}</ExternalLink>
								</span>
								<span className="shrink-0 text-muted-foreground">
									{new URL(url).hostname}
								</span>
							</li>
						))}
					</ul>
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
