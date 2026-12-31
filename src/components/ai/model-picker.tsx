import { Mic, Plus } from "lucide-react";
import { useState } from "react";
import { FormField } from "#/components/form/form-field";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import type { AvailableModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";

/** OpenRouter has hundreds. Typing finds the others. */
const SHOWN = 50;

const isWordIn = (text: string, id: string) =>
	text
		.toLowerCase()
		.split(/\s+/)
		.every((word) => id.toLowerCase().includes(word));

/** Finds a model of the provider, or takes a name that its list doesn't have. */
export function ModelPicker({
	available,
	onPick,
}: {
	/** Without those that are picked already. */
	available: AvailableModel[];
	onPick: (model: AvailableModel) => void;
}) {
	const [typed, setTyped] = useState("");
	const name = typed.trim();
	const found = available
		.filter(({ id }) => isWordIn(name, id))
		.slice(0, SHOWN);
	const isNew = !!name && !available.some(({ id }) => id === name);
	const items = isNew ? [...found, { id: name, kind: "text" as const }] : found;

	return (
		<FormField label={m.ai_model_add()}>
			{(control) => (
				<Combobox
					items={items}
					filter={null}
					value={null}
					onValueChange={(model: AvailableModel | null) => {
						if (!model) return;
						onPick(model);
						setTyped("");
					}}
					inputValue={typed}
					onInputValueChange={(text, { reason }) => {
						if (reason === "input-change") setTyped(text);
					}}
					itemToStringLabel={(model) => model?.id ?? ""}
					autoHighlight
				>
					<ComboboxInput
						{...control}
						showTrigger={false}
						placeholder={m.ai_model_search()}
						autoComplete="off"
					/>
					<ComboboxContent>
						<ComboboxEmpty>{m.ai_model_search()}</ComboboxEmpty>
						<ComboboxList>
							{(model: AvailableModel) => (
								<ComboboxItem key={model.id} value={model}>
									{isNew && model.id === name ? (
										<>
											<Plus />
											{m.ai_model_use({ name })}
										</>
									) : (
										<>
											<span className="min-w-0 wrap-anywhere">{model.id}</span>
											{model.kind === "transcription" && <Mic />}
										</>
									)}
								</ComboboxItem>
							)}
						</ComboboxList>
					</ComboboxContent>
				</Combobox>
			)}
		</FormField>
	);
}
