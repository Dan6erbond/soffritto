import { ShieldQuestion } from "lucide-react";
import { EntityBadge } from "#/components/entities/entity-badge";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemFooter,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import type { useReply } from "#/hooks/use-reply";
import type { ToolSubject } from "#/lib/ai/tool-subjects";
import { m } from "#/paraglide/messages";

/** Asks before a tool runs, and names what it would change. */
export function ToolApproval({
	title,
	subjects,
	reply,
	isReplying,
}: ReturnType<typeof useReply> & { title: string; subjects: ToolSubject[] }) {
	return (
		<Item
			variant="outline"
			size="sm"
			render={<section aria-label={m.chat_approve_question()} />}
		>
			<ItemMedia variant="icon">
				<ShieldQuestion />
			</ItemMedia>
			<ItemContent className="min-w-0">
				<ItemTitle>{title}</ItemTitle>
				<ItemDescription>{m.chat_approve_question()}</ItemDescription>
				<ul className="mt-1 max-h-60 space-y-1 overflow-y-auto">
					{subjects.map(({ kind, id, changes }, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: the AI can name one twice, and the list never changes.
						<li key={index} className="flex flex-wrap items-center gap-1.5">
							<EntityBadge kind={kind} id={id} name={m.chat_gone()} />
							{changes && (
								<span className="text-muted-foreground">{changes}</span>
							)}
						</li>
					))}
				</ul>
			</ItemContent>
			<ItemFooter className="justify-end">
				<Button
					variant="outline"
					size="sm"
					disabled={isReplying}
					onClick={() => reply({ approved: false })}
				>
					{m.chat_decline()}
				</Button>
				<Button
					size="sm"
					disabled={isReplying}
					onClick={() => reply({ approved: true })}
				>
					{m.chat_approve()}
				</Button>
			</ItemFooter>
		</Item>
	);
}
