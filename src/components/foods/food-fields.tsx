import type { ReactNode } from "react";
import type { z } from "zod";
import { withFieldGroup } from "#/components/form/use-app-form";
import { FieldLegend, FieldSet } from "#/components/ui/field";
import { useFoodCategories } from "#/hooks/use-food-categories";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import type { foodFormSchema } from "#/lib/schemas/food";
import { m } from "#/paraglide/messages";
import { MeasureFields } from "./measure-fields";

/** What `foodFormSchema` needs in a new form. */
export const emptyFood: z.input<typeof foodFormSchema> = { category: null };

/** For the `fields` of `FoodFields`, in a form that has them at its top. */
export const foodFieldNames = {
	name: "name",
	pluralName: "pluralName",
	aliases: "aliases",
	category: "category",
	nutrition: "nutrition",
	gramsPerMl: "gramsPerMl",
	measures: "measures",
} as const;

/** What a food is made of, in every form that edits one. */
export const FoodFields = withFieldGroup({
	defaultValues: emptyFood,
	props: { belowName: undefined as ReactNode },
	render: function Render({ group, belowName }) {
		const categories = useFoodCategories();
		return (
			<>
				<group.AppField name="name">
					{(field) => (
						<field.LocalizedField label={m.field_name()}>
							{(input) => <field.TextField {...input} autoComplete="off" />}
						</field.LocalizedField>
					)}
				</group.AppField>
				{belowName}
				<group.AppField name="category">
					{(field) => (
						<field.ChoiceField
							label={m.food_category()}
							choices={categories}
							labels={foodCategoryLabels}
							icons={foodCategoryIcons}
						/>
					)}
				</group.AppField>
				<group.AppField name="pluralName">
					{(field) => (
						<field.LocalizedField label={m.food_plural_name()}>
							{(input) => <field.TextField {...input} autoComplete="off" />}
						</field.LocalizedField>
					)}
				</group.AppField>
				<group.AppField name="aliases">
					{(field) => (
						<field.LocalizedField label={m.food_aliases()}>
							{(input) => <field.TagsField {...input} />}
						</field.LocalizedField>
					)}
				</group.AppField>
				<FieldSet>
					<FieldLegend variant="label">{m.food_nutrition()}</FieldLegend>
					<div className="grid grid-cols-2 gap-4 @xl/field-group:grid-cols-4">
						<group.AppField name="nutrition.kcal">
							{(field) => (
								<field.TextField
									inputMode="decimal"
									autoComplete="off"
									label={m.nutrition_kcal()}
								/>
							)}
						</group.AppField>
						<group.AppField name="nutrition.protein">
							{(field) => (
								<field.TextField
									inputMode="decimal"
									autoComplete="off"
									label={m.nutrition_protein()}
								/>
							)}
						</group.AppField>
						<group.AppField name="nutrition.fat">
							{(field) => (
								<field.TextField
									inputMode="decimal"
									autoComplete="off"
									label={m.nutrition_fat()}
								/>
							)}
						</group.AppField>
						<group.AppField name="nutrition.carbs">
							{(field) => (
								<field.TextField
									inputMode="decimal"
									autoComplete="off"
									label={m.nutrition_carbs()}
								/>
							)}
						</group.AppField>
					</div>
				</FieldSet>
				<group.AppField name="gramsPerMl">
					{(field) => (
						<field.TextField
							inputMode="decimal"
							autoComplete="off"
							label={m.food_weight_of_100_ml_label()}
							description={m.food_weight_of_100_ml_hint()}
						/>
					)}
				</group.AppField>
				<MeasureFields form={group} fields={{ measures: "measures" }} />
			</>
		);
	},
});
