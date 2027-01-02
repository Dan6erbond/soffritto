import { useSelector } from "@tanstack/react-form";
import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { AmountText } from "#/components/foods/amount-text";
import { AmountField } from "#/components/form/amount-field";
import { withForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { PopoverSheet } from "#/components/popover-sheet";
import { Button } from "#/components/ui/button";
import {
	Combobox,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { useLocalized } from "#/hooks/use-localized";
import { foldText } from "#/lib/fold-text";
import { foodFits, foodSearchText } from "#/lib/food";
import { generateId } from "#/lib/id";
import { type ReadLine, readLine } from "#/lib/recipes/read-line";
import { typedUseAmount } from "#/lib/recipes/typed-line";
import type { Localized } from "#/lib/schemas/common/localized";
import type { UseInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";
import { LineText } from "./line-text";
import { type RecipePart, useRecipeParts } from "./recipe-parts";
import { useAddLines } from "./use-add-lines";

/** What one step takes from the ingredients of the recipe. */
export const StepUses = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: function Render({ form, index }) {
		const id = useId();
		const localize = useLocalized();
		const { partOfUse } = useRecipeParts();
		const path = `steps[${index}].uses` as const;
		const uses =
			useSelector(form.store, ({ values }) => values.steps[index]?.uses) ?? [];
		const addLines = useAddLines((change) =>
			form.setFieldValue("lines", change),
		);
		const add = (use: Pick<UseInput, "lineId" | "amount">) =>
			form.setFieldValue(path, (current) => [
				...(current ?? []),
				{ id: generateId(), note: undefined, ...use },
			]);

		return (
			<Field>
				<FieldLabel htmlFor={id}>{m.recipe_step_uses_add()}</FieldLabel>
				{uses.length > 0 && (
					<ul
						aria-label={m.recipe_step_uses()}
						className="flex flex-wrap gap-2"
					>
						{uses.map(({ id: useId, note }, place) => {
							const part = partOfUse(useId);
							const amountPath =
								`steps[${index}].uses[${place}].amount` as const;
							if (!part) return null;
							const name = localize(part.food.name)?.value ?? "";
							return (
								<li
									key={useId}
									className="flex max-w-full items-center rounded-md border"
								>
									<PopoverSheet
										title={name}
										trigger={
											<Button
												variant="ghost"
												size="sm"
												className="h-auto min-h-7 shrink py-1 text-left font-normal whitespace-normal wrap-anywhere"
											>
												<span>
													<LineText
														amount={part.amount}
														food={part.food}
														note={note as Localized<string> | undefined}
													/>
												</span>
											</Button>
										}
									>
										<AmountField
											key={amountPath}
											form={form}
											fields={amountPath}
											label={m.recipe_line_amount()}
											measures={part.food.measures}
										/>
										<FieldDescription>
											{m.recipe_step_use_hint()}
										</FieldDescription>
										<form.AppField name={`steps[${index}].uses[${place}].note`}>
											{(field) => (
												<field.LocalizedField label={m.recipe_line_note()}>
													{(input) => (
														<field.TextField {...input} autoComplete="off" />
													)}
												</field.LocalizedField>
											)}
										</form.AppField>
									</PopoverSheet>
									<IconTooltip label={m.recipe_step_use_remove({ line: name })}>
										<Button
											variant="ghost"
											size="icon-xs"
											onClick={() =>
												form.setFieldValue(path, (current) =>
													current?.filter((use) => use.id !== useId),
												)
											}
										>
											<X />
										</Button>
									</IconTooltip>
								</li>
							);
						})}
					</ul>
				)}
				<PartPicker
					id={id}
					except={uses.map(({ lineId }) => lineId)}
					onPick={(part, read) => {
						const line = form.state.values.lines.find(
							(line) => line.id === part.id,
						);
						if (!line) return;
						add({
							lineId: part.id,
							amount: typedUseAmount(read, line, part.food.measures ?? []),
						});
					}}
					onCreate={(typed) => {
						const [lineId] = addLines([typed]);
						add({ lineId, amount: { value: "", unit: "g" } });
					}}
				/>
			</Field>
		);
	},
});

/** The value of the option that adds a line. Never the id of one. */
const CREATE = "create";

/** Finds a line by what someone types, such as "1 onion", and offers to add one. */
function PartPicker({
	id,
	except,
	onPick,
	onCreate,
}: {
	id: string;
	except: string[];
	onPick: (part: RecipePart, read: ReadLine) => void;
	onCreate: (typed: string) => void;
}) {
	const localize = useLocalized();
	const { parts, balanceOf } = useRecipeParts();
	const [typed, setTyped] = useState("");
	const read = readLine(typed);
	const names = [read.name, read.split?.name ?? read.name];

	const offered = parts.filter(
		({ id, food }) =>
			!except.includes(id) &&
			names.some(
				(name) =>
					foldText(foodSearchText(food)).includes(foldText(name)) ||
					foodFits(food, name),
			),
	);
	const isKnown = parts.some(({ food }) =>
		names.some((name) => foodFits(food, name)),
	);
	const items = [
		...offered.map(({ id }) => id),
		...(typed.trim() && !isKnown ? [CREATE] : []),
	];

	return (
		<Combobox
			items={items}
			filter={null}
			value={null}
			onValueChange={(picked: string | null) => {
				const part = offered.find(({ id }) => id === picked);
				if (part) onPick(part, read);
				else if (picked === CREATE) onCreate(typed.trim());
				setTyped("");
			}}
			inputValue={typed}
			onInputValueChange={(text, { reason }) => {
				if (reason === "input-change") setTyped(text);
			}}
			onOpenChange={(open) => {
				if (!open) setTyped("");
			}}
			autoHighlight
		>
			<ComboboxInput
				id={id}
				showTrigger={false}
				placeholder={m.recipe_step_uses_example()}
			/>
			<ComboboxContent className={items.length === 0 ? "hidden" : undefined}>
				<ComboboxList>
					{(item: string) => {
						const part = offered.find(({ id }) => id === item);
						if (!part) {
							return (
								<ComboboxItem key={item} value={item}>
									<Plus />
									{m.recipe_step_uses_create({ line: typed.trim() })}
								</ComboboxItem>
							);
						}
						const name = localize(part.food.name);
						const { left = part.amount } = balanceOf(part.id) ?? {};
						return (
							<ComboboxItem key={item} value={item}>
								<span lang={name?.language}>{name?.value}</span>
								{left && (
									<span className="ml-auto text-muted-foreground">
										<AmountText
											amount={left}
											measures={part.food.measures}
											withoutPiece
										/>
									</span>
								)}
							</ComboboxItem>
						);
					}}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
