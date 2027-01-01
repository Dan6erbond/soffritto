import { Check, MessageCircleQuestion } from "lucide-react";
import { EntityChip } from "#/components/entities/entity-badge";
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
import type { AskUser } from "#/lib/schemas/chat-tool";
import { m } from "#/paraglide/messages";

/** Two records can have the same name, so the AI also gets the id back. */
const answerOf = ({ label, ingredientId }: AskUser["options"][number]) =>
	ingredientId ? `${label} (${ingredientId})` : label;

/** A question of the AI, with its choices as buttons until someone has answered. */
export function ToolQuestion({
	question: { question, options },
	answer,
	isOpen,
	reply,
	isReplying,
}: ReturnType<typeof useReply> & {
	question: AskUser;
	/** What someone has tapped. */
	answer?: string;
	isOpen: boolean;
}) {
	return (
		<Item
			variant="outline"
			size="sm"
			render={<section aria-label={question} />}
		>
			<ItemMedia variant="icon">
				<MessageCircleQuestion />
			</ItemMedia>
			<ItemContent className="min-w-0">
				<ItemTitle>{question}</ItemTitle>
				{isOpen && <ItemDescription>{m.chat_question_hint()}</ItemDescription>}
			</ItemContent>
			<ItemFooter className="flex-wrap justify-start">
				{options.map((option, index) => {
					const { label, ingredientId } = option;
					const isPicked = answer === answerOf(option);
					return (
						<Button
							// biome-ignore lint/suspicious/noArrayIndexKey: the AI can write one twice, and the list never changes.
							key={index}
							variant={isPicked ? "secondary" : "outline"}
							size="sm"
							className="h-auto min-h-8 max-w-full whitespace-normal"
							disabled={!isOpen || isReplying}
							onClick={() => reply({ answer: answerOf(option) })}
						>
							{isPicked && <Check />}
							{ingredientId ? (
								<EntityChip kind="ingredient" id={ingredientId} name={label} />
							) : (
								label
							)}
						</Button>
					);
				})}
			</ItemFooter>
		</Item>
	);
}
