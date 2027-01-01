import { useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { round } from "es-toolkit";
import { Check, X } from "lucide-react";
import { type ComponentProps, useRef, useState } from "react";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { EntityPicker } from "#/components/entities/entity-picker";
import { AmountField } from "#/components/form/amount-field";
import { FormField } from "#/components/form/form-field";
import { useFormLanguage } from "#/components/form/form-language";
import { withForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { carryMeasureOver } from "#/lib/recipes/measures";
import { scalingOf } from "#/lib/recipes/scale";
import { scalingIcons, scalingLabels } from "#/lib/scalings";
import { NEW_MEASURE } from "#/lib/schemas/common/amount";
import { scalingSchema } from "#/lib/schemas/common/scaling";
import type { Entity } from "#/lib/schemas/entity";
import type { LineInput, UseInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { CheckLineBadge } from "./check-line";
import { recipeInput } from "./empty-recipe";
import { foodOfItem, itemQuery } from "./item-food";
import { LineBalance } from "./line-balance";
import { LineText } from "./line-text";
import { NewInLineBadge, NewInLineFields } from "./new-in-line";
import { useRecipeParts } from "./recipe-parts";

/** One line, as text. Clicking it opens its fields. */
export const LineFields = withForm({
	defaultValues: recipeInput,
	props: { index: 0, remove: () => {} },
	render: function Render({ form, index, remove }) {
		const [isOpen, setOpen] = useState(false);
		const text = useRef<HTMLButtonElement>(null);
		const localize = useLocalized();
		const line = useSelector(form.store, ({ values }) => values.lines[index]);
		const hasMistake = useSelector(
			form.store,
			({ submissionAttempts, fieldMeta }) =>
				submissionAttempts > 0 &&
				Object.entries(fieldMeta).some(
					([name, meta]) =>
						name.startsWith(`lines[${index}].`) && !!meta?.errors.length,
				),
		);
		const { parts, isUsed } = useRecipeParts();
		const part = parts.find(({ id }) => id === line?.id);
		if (!line || !part) return null;

		const name = localize(part.food.name)?.value ?? "";
		const removeButton = isUsed(part.id) ? (
			<ConfirmDialog
				trigger={<RemoveButton line={name} />}
				title={m.recipe_line_remove_title({ line: name })}
				description={m.recipe_line_remove_description()}
				confirm={m.recipe_line_remove_confirm()}
				onConfirm={remove}
			/>
		) : (
			<RemoveButton line={name} onClick={remove} />
		);

		if (!isOpen && !hasMistake) {
			return (
				<div className="flex items-center gap-1">
					<div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
						<Button
							ref={text}
							variant="ghost"
							className="h-auto min-h-8 min-w-1/2 flex-1 shrink justify-start text-left font-normal whitespace-normal wrap-anywhere"
							onClick={() => setOpen(true)}
						>
							<span>
								<LineText
									amount={part.amount}
									food={part.food}
									note={line.note as Entity["name"] | undefined}
									isOptional={line.isOptional}
								/>
							</span>
						</Button>
						<NewInLineBadge form={form} index={index} />
						<CheckLineBadge form={form} index={index} />
						<div className="basis-full empty:hidden">
							<LineBalance
								part={part}
								onRaise={({ value }) =>
									form.setFieldValue(
										`lines[${index}].amount.value`,
										String(round(value, 3)),
									)
								}
							/>
						</div>
					</div>
					{removeButton}
				</div>
			);
		}

		const close = () => {
			setOpen(false);
			// The button is only there after the fields are gone.
			requestAnimationFrame(() => text.current?.focus());
		};
		return (
			// biome-ignore lint/a11y/noStaticElementInteractions: Enter is a shortcut for the button below.
			<div
				className="@container flex flex-col gap-3 p-1"
				onKeyDown={(event) => {
					if (event.key !== "Enter" || event.defaultPrevented) return;
					if (!(event.target instanceof HTMLInputElement)) return;
					event.preventDefault();
					close();
				}}
			>
				<div className="grid gap-3 @md:grid-cols-2">
					<AmountField
						key={index}
						form={form}
						fields={`lines[${index}].amount`}
						label={m.recipe_line_amount()}
						measures={part.food.measures?.filter(
							({ id }) => id !== NEW_MEASURE,
						)}
						newMeasure={
							line.item.kind === "recipe"
								? undefined
								: localize(line.newMeasure?.name as Entity["name"] | undefined)
										?.value || m.recipe_measure_new()
						}
						autoFocus={isOpen}
					/>
					<LineItemField form={form} index={index} />
				</div>
				<NewInLineFields form={form} index={index} />
				<div className="grid gap-3 @md:grid-cols-2">
					<form.AppField name={`lines[${index}].note`}>
						{(field) => (
							<field.LocalizedField label={m.recipe_line_note()}>
								{(input) => <field.TextField {...input} autoComplete="off" />}
							</field.LocalizedField>
						)}
					</form.AppField>
					<form.AppField name={`lines[${index}].scaling`}>
						{(field) => (
							<field.ChoiceField
								label={m.scaling_label()}
								choices={scalingSchema.options}
								labels={scalingLabels}
								icons={scalingIcons}
								fallback={scalingOf(part.food)}
							/>
						)}
					</form.AppField>
				</div>
				<div className="flex items-center gap-2">
					<form.AppField name={`lines[${index}].isOptional`}>
						{(field) => <field.SwitchField label={m.recipe_line_optional()} />}
					</form.AppField>
					<Button
						variant="outline"
						size="sm"
						className="ml-auto"
						onClick={close}
					>
						<Check />
						{m.recipe_line_close()}
					</Button>
					{removeButton}
				</div>
			</div>
		);
	},
});

function RemoveButton({
	line,
	...props
}: ComponentProps<typeof Button> & { line: string }) {
	return (
		<IconTooltip label={m.recipe_line_remove({ line })}>
			<Button variant="ghost" size="icon-sm" {...props}>
				<X />
			</Button>
		</IconTooltip>
	);
}

/** Picks the ingredient or recipe of a line, or takes what is typed as a new one. */
const LineItemField = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: function Render({ form, index }) {
		const language = useFormLanguage()?.language ?? getLocale();
		const localize = useLocalized();
		const queryClient = useQueryClient();
		const workspace = useWorkspace();
		const { recipeId } = useRecipeParts();

		/** Each ingredient has its own measures, so the line has to count in the right one. */
		async function change(item: LineInput["item"]) {
			const before = form.getFieldValue(`lines[${index}]`);
			form.setFieldValue(`lines[${index}].item`, item);
			form.setFieldValue(`lines[${index}].check`, undefined);
			const measuresOf = async ({ kind, id }: LineInput["item"]) => {
				if (!id) return [];
				const found = await queryClient.fetchQuery(
					itemQuery(workspace, { kind, id }),
				);
				return foodOfItem({ kind }, found)?.measures ?? [];
			};
			const measuresBefore = await measuresOf(before.item);
			const measures = await measuresOf(item);
			const { unit, newMeasure } = carryMeasureOver(
				before,
				measuresBefore,
				measures,
			);
			form.setFieldValue("lines", (lines) =>
				lines.map((line) =>
					line.item === item
						? { ...line, amount: { ...line.amount, unit }, newMeasure }
						: line,
				),
			);
			const { steps } = form.state.values;
			const isOfLine = ({ lineId }: UseInput) => lineId === before.id;
			if (!steps.some(({ uses }) => uses?.some(isOfLine))) return;
			form.setFieldValue(
				"steps",
				steps.map((step) => ({
					...step,
					uses: step.uses?.map((use) => {
						if (!isOfLine(use)) return use;
						const { unit } = carryMeasureOver(use, measuresBefore, measures);
						return { ...use, amount: { ...use.amount, unit } };
					}),
				})),
			);
		}

		return (
			<form.AppField name={`lines[${index}].item`}>
				{(field) => {
					const { value } = field.state;
					return (
						<FormField label={m.recipe_line_item()}>
							{(control) => (
								<EntityPicker
									kinds={["ingredient", "recipe"]}
									except={recipeId}
									value={
										value?.id ? { kind: value.kind, id: value.id } : undefined
									}
									name={
										localize(value?.name as Entity["name"] | undefined)
											?.value ?? ""
									}
									onPick={(picked) =>
										change({
											kind: picked?.kind ?? "ingredient",
											id: picked?._id,
											name: picked?.name ?? {},
											category: "other",
										})
									}
									// Saving the recipe finds the food by its name.
									onPickTemplate={({ name }) =>
										change({
											kind: "ingredient",
											id: undefined,
											name,
											category: "other",
										})
									}
									onCreate={(name) =>
										change({
											kind: "ingredient",
											id: undefined,
											name: { [language]: name },
											category: "other",
										})
									}
									keepsTyped
									control={{ ...control, onBlur: field.handleBlur }}
								/>
							)}
						</FormField>
					);
				}}
			</form.AppField>
		);
	},
});
