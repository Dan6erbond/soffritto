import { Sparkles } from "lucide-react";
import { withForm } from "#/components/form/use-app-form";
import { PopoverSheet } from "#/components/popover-sheet";
import { Button } from "#/components/ui/button";
import { FieldDescription } from "#/components/ui/field";
import { useFoodCategories } from "#/hooks/use-food-categories";
import { useLocalized } from "#/hooks/use-localized";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { newInLine } from "#/lib/recipes/typed-line";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";

/** What to know about an ingredient and a measure that saving the recipe creates. */
export const NewInLineFields = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: function Render({ form, index }) {
		const categories = useFoodCategories();
		return (
			<form.Subscribe selector={({ values }) => values.lines[index]}>
				{(line) => {
					const created = line && newInLine(line);
					return (
						<>
							{created?.ingredient && (
								<form.AppField name={`lines[${index}].ingredient.category`}>
									{(field) => (
										<field.ChoiceField
											label={m.food_category()}
											choices={categories}
											labels={foodCategoryLabels}
											icons={foodCategoryIcons}
										/>
									)}
								</form.AppField>
							)}
							{created?.measure && (
								<div className="grid grid-cols-2 items-end gap-2">
									<form.AppField name={`lines[${index}].newMeasure.name`}>
										{(field) => (
											<field.LocalizedField label={m.food_measure_name()}>
												{(input) => (
													<field.TextField {...input} autoComplete="off" />
												)}
											</field.LocalizedField>
										)}
									</form.AppField>
									<form.AppField name={`lines[${index}].newMeasure.grams`}>
										{(field) => (
											<field.TextField
												label={m.recipe_measure_weight()}
												inputMode="decimal"
												autoComplete="off"
											/>
										)}
									</form.AppField>
								</div>
							)}
						</>
					);
				}}
			</form.Subscribe>
		);
	},
});

/** Marks a line that adds to the workspace's ingredients, and asks what to know about it. */
export const NewInLineBadge = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: function Render({ form, index }) {
		const localize = useLocalized();
		return (
			<form.Subscribe
				selector={({ values }) => {
					const line = values.lines[index];
					if (!line) return "";
					const { ingredient, measure } = newInLine(line);
					return [localize(ingredient)?.value, localize(measure)?.value]
						.filter(Boolean)
						.join(", ");
				}}
			>
				{(names) =>
					names && (
						<PopoverSheet
							title={m.recipe_line_new_title()}
							trigger={
								<Button
									variant="secondary"
									size="xs"
									// Most are known a moment after they were typed.
									className="max-w-full shrink animate-in fade-in fill-mode-backwards delay-500"
								>
									<Sparkles />
									<span className="truncate">
										{m.recipe_line_new({ names })}
									</span>
								</Button>
							}
						>
							<FieldDescription>{m.recipe_line_new_hint()}</FieldDescription>
							<NewInLineFields form={form} index={index} />
						</PopoverSheet>
					)
				}
			</form.Subscribe>
		);
	},
});
