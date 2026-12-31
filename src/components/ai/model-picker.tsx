import { useVirtualizer } from "@tanstack/react-virtual";
import { Mic, Plus, Search } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { FormField } from "#/components/form/form-field";
import {
	Combobox,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import { InputGroupAddon } from "#/components/ui/input-group";
import { formatNumber } from "#/lib/format-number";
import type { AvailableModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";

/** The height of a line in the list, in pixels. */
const LINE = 32;

const hasWords = (id: string, text: string) =>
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
	const name = useDeferredValue(typed.trim());
	const found = useMemo(
		() => available.filter(({ id }) => hasWords(id, name)),
		[available, name],
	);
	const isNew = !!name && !available.some(({ id }) => id === name);
	const items = isNew ? [...found, { id: name, kind: "text" as const }] : found;

	const scroller = useRef<HTMLDivElement>(null);
	// OpenRouter has hundreds, so only the visible lines are rendered.
	const lines = useVirtualizer({
		count: items.length,
		getScrollElement: () => scroller.current,
		estimateSize: () => LINE,
		overscan: 10,
	});

	return (
		<FormField label={m.ai_model_add()}>
			{(control) => (
				<Combobox
					inline
					open
					virtualized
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
						if (reason !== "input-change") return;
						setTyped(text);
						lines.scrollToOffset(0);
					}}
					onItemHighlighted={(_, { reason, index }) => {
						if (reason === "keyboard" && index >= 0) lines.scrollToIndex(index);
					}}
					itemToStringLabel={(model) => model?.id ?? ""}
					autoHighlight
				>
					<ComboboxInput
						{...control}
						showTrigger={false}
						placeholder={m.ai_model_search()}
						autoComplete="off"
					>
						<InputGroupAddon>
							<Search />
						</InputGroupAddon>
					</ComboboxInput>
					<div
						ref={scroller}
						hidden={items.length === 0}
						className="scrollbar-thin scrollbar-track-transparent max-h-72 overflow-y-auto overscroll-contain rounded-lg border p-1"
					>
						<ComboboxList
							className="relative max-h-none overflow-visible p-0"
							style={{ height: lines.getTotalSize() }}
						>
							{lines.getVirtualItems().map(({ index, start }) => {
								const model = items[index];
								if (!model) return null;
								return (
									<ComboboxItem
										key={model.id}
										value={model}
										index={index}
										aria-setsize={items.length}
										aria-posinset={index + 1}
										className="absolute inset-x-0 top-0 pr-2"
										style={{
											height: LINE,
											transform: `translateY(${start}px)`,
										}}
									>
										{isNew && index === found.length ? (
											<>
												<Plus />
												<span className="truncate">
													{m.ai_model_use({ name })}
												</span>
											</>
										) : (
											<>
												<span
													className="min-w-0 flex-1 truncate"
													title={model.id}
												>
													{model.id}
												</span>
												{model.kind === "transcription" && <Mic />}
												{model.contextWindow && (
													<span className="text-xs text-muted-foreground">
														{m.ai_model_tokens({
															tokens: formatNumber(model.contextWindow, {
																notation: "compact",
															}),
														})}
													</span>
												)}
											</>
										)}
									</ComboboxItem>
								);
							})}
						</ComboboxList>
					</div>
				</Combobox>
			)}
		</FormField>
	);
}
