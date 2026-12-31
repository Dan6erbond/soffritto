import { Globe } from "lucide-react";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "#/components/ui/trace";
import { searchedFor } from "#/lib/ai/searches";
import { parseJson } from "#/lib/chats";
import { m } from "#/paraglide/messages";
import type { ToolCallPart } from "./tool-call";

/** A search of the web that the provider ran. What it found stands below the answer. */
export function ToolSearch({ call }: { call: ToolCallPart }) {
	const query = searchedFor(parseJson(call.arguments));
	return (
		<Trace>
			<TraceLine>
				<TraceIcon>
					<Globe />
				</TraceIcon>
				<TraceTitle>
					{query ? m.chat_searched_for({ query }) : m.chat_searched()}
				</TraceTitle>
			</TraceLine>
		</Trace>
	);
}
