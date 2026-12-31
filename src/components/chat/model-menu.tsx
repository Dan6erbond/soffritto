import { ChevronDown } from "lucide-react";
import { ModelGroups } from "#/components/ai/model-groups";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { InputGroupButton } from "#/components/ui/input-group";
import { useChatModels } from "#/hooks/use-chat";
import type { ModelChoice, OfferedModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";

const keyOf = ({ providerId, model }: ModelChoice) => `${providerId} ${model}`;

/** Picks who answers next. Shows the name only while there's nothing to pick. */
export function ModelMenu({
	value,
	onChange,
}: {
	value: OfferedModel;
	onChange: (model: OfferedModel) => void;
}) {
	const models = useChatModels();
	if (models.length === 1) {
		return <span className="truncate px-1 text-xs">{value.model}</span>;
	}
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<InputGroupButton
						size="sm"
						variant="ghost"
						className="min-w-0 shrink"
						aria-label={m.chat_model({ model: value.model })}
					/>
				}
			>
				<span className="truncate">{value.model}</span>
				<ChevronDown />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-auto max-w-80">
				<DropdownMenuRadioGroup
					value={keyOf(value)}
					onValueChange={(key) => {
						const picked = models.find((model) => keyOf(model) === key);
						if (picked) onChange(picked);
					}}
				>
					<ModelGroups models={models}>
						{(model) => (
							<DropdownMenuRadioItem
								key={keyOf(model)}
								value={keyOf(model)}
								closeOnClick
							>
								<span className="wrap-anywhere">{model.model}</span>
							</DropdownMenuRadioItem>
						)}
					</ModelGroups>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
