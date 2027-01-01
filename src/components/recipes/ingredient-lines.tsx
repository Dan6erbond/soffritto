import { withForm } from "#/components/form/use-app-form";
import { useLocalized } from "#/hooks/use-localized";
import type { Entity } from "#/lib/schemas/entity";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";
import { LineFields } from "./line-fields";
import { QuickLine } from "./quick-line";
import { useAddLines } from "./use-add-lines";

/** The ingredients of a recipe, and the line that adds more of them. */
export const IngredientLines = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const localize = useLocalized();
		const add = useAddLines((change) => form.setFieldValue("lines", change));

		return (
			<>
				<form.AppField name="lines" mode="array">
					{(field) => (
						<field.SortedListField
							label={m.recipe_ingredients()}
							getLabel={({ ingredient }: LineInput) =>
								localize(ingredient.name as Entity["name"])?.value ?? ""
							}
						>
							{({ id, index, remove }) => (
								<LineFields
									form={form}
									index={index}
									remove={() => {
										remove();
										const { steps } = form.state.values;
										if (
											!steps.some(({ uses }) =>
												uses?.some(({ lineId }) => lineId === id),
											)
										) {
											return;
										}
										form.setFieldValue(
											"steps",
											steps.map((step) => ({
												...step,
												uses: step.uses?.filter(({ lineId }) => lineId !== id),
											})),
										);
									}}
								/>
							)}
						</field.SortedListField>
					)}
				</form.AppField>
				<QuickLine onAdd={add} />
			</>
		);
	},
});
