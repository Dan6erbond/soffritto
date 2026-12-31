import { convexQuery } from "@convex-dev/react-query";
import { useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useRef, useState } from "react";
import { EntityPicker } from "#/components/entities/entity-picker";
import { AmountField } from "#/components/form/amount-field";
import { FormField } from "#/components/form/form-field";
import { useFormLanguage } from "#/components/form/form-language";
import { withForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { Field, FieldLabel } from "#/components/ui/field";
import { Switch } from "#/components/ui/switch";
import { useIngredientPreview } from "#/hooks/use-ingredient";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { carryMeasureOver } from "#/lib/recipes/measures";
import { amountInput, NEW_MEASURE } from "#/lib/schemas/common/amount";
import type { Entity } from "#/lib/schemas/entity";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { recipeInput } from "./empty-recipe";
import { LineText } from "./line-text";
import { NewInLineBadge, NewInLineFields } from "./new-in-line";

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
		const known = useIngredientPreview(line?.ingredient.id);
		if (!line) return null;

		const names = known ?? { name: line.ingredient.name as Entity["name"] };
		const name = localize(names.name)?.value ?? "";
		const removeButton = (
			<IconTooltip label={m.recipe_line_remove({ line: name })}>
				<Button variant="ghost" size="icon-sm" onClick={remove}>
					<X />
				</Button>
			</IconTooltip>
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
									amount={amountInput.safeParse(line.amount).data}
									note={line.note as Entity["name"] | undefined}
									isOptional={line.isOptional}
									food={{
										...names,
										measures: [
											...(known?.measures ?? []),
											...(line.newMeasure
												? [
														{
															id: NEW_MEASURE,
															name: line.newMeasure.name as Entity["name"],
														},
													]
												: []),
										],
									}}
								/>
							</span>
						</Button>
						<NewInLineBadge form={form} index={index} />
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
						measures={known?.measures}
						newMeasure={
							localize(line.newMeasure?.name as Entity["name"] | undefined)
								?.value || m.recipe_measure_new()
						}
						autoFocus={isOpen}
					/>
					<LineIngredientField form={form} index={index} />
				</div>
				<NewInLineFields form={form} index={index} />
				<form.AppField name={`lines[${index}].note`}>
					{(field) => (
						<field.LocalizedField label={m.recipe_line_note()}>
							{(input) => <field.TextField {...input} autoComplete="off" />}
						</field.LocalizedField>
					)}
				</form.AppField>
				<div className="flex items-center gap-2">
					<form.AppField name={`lines[${index}].isOptional`}>
						{(field) => {
							const id = `${form.formId}-${field.name}`;
							return (
								<Field orientation="horizontal" className="w-auto">
									<Switch
										id={id}
										checked={field.state.value ?? false}
										onCheckedChange={(next) => field.handleChange(next)}
									/>
									<FieldLabel htmlFor={id}>
										{m.recipe_line_optional()}
									</FieldLabel>
								</Field>
							);
						}}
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

/** Picks the ingredient of a line, or takes what is typed as a new one. */
const LineIngredientField = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: function Render({ form, index }) {
		const language = useFormLanguage()?.language ?? getLocale();
		const localize = useLocalized();
		const queryClient = useQueryClient();
		const { _id: workspaceId } = useWorkspace();

		/** Each ingredient has its own measures, so the line has to count in the right one. */
		async function change(ingredient: LineInput["ingredient"]) {
			const before = form.getFieldValue(`lines[${index}]`);
			form.setFieldValue(`lines[${index}].ingredient`, ingredient);
			const measuresOf = async (id: string | undefined) => {
				if (!id) return [];
				const found = await queryClient.fetchQuery(
					convexQuery(api.ingredients.preview, { workspaceId, id }),
				);
				return found?.measures ?? [];
			};
			const { unit, newMeasure } = carryMeasureOver(
				before,
				await measuresOf(before.ingredient.id),
				await measuresOf(ingredient.id),
			);
			form.setFieldValue("lines", (lines) =>
				lines.map((line) =>
					line.ingredient === ingredient
						? { ...line, amount: { ...line.amount, unit }, newMeasure }
						: line,
				),
			);
		}

		return (
			<form.AppField name={`lines[${index}].ingredient`}>
				{(field) => {
					const { value } = field.state;
					return (
						<FormField label={m.recipe_line_ingredient()}>
							{(control) => (
								<EntityPicker
									kind="ingredient"
									value={value?.id}
									name={
										localize(value?.name as Entity["name"] | undefined)
											?.value ?? ""
									}
									onPick={(picked) =>
										change({
											id: picked?._id,
											name: picked?.name ?? {},
											category: "other",
										})
									}
									// Saving the recipe finds the food by its name.
									onPickTemplate={({ name }) =>
										change({ id: undefined, name, category: "other" })
									}
									onCreate={(name) =>
										change({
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
