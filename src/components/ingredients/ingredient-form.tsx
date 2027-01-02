import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useDebounceValue } from "usehooks-ts";
import { z } from "zod";
import {
	emptyFood,
	FoodFields,
	foodFieldNames,
} from "#/components/foods/food-fields";
import { FormRoot } from "#/components/form/form-root";
import { withForm } from "#/components/form/use-app-form";
import { FieldLegend, FieldSet } from "#/components/ui/field";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { ingredientLink } from "#/lib/links";
import { scalingOf } from "#/lib/recipes/scale";
import { scalingIcons, scalingLabels } from "#/lib/scalings";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { scalingSchema } from "#/lib/schemas/common/scaling";
import type { SuggestedFood } from "#/lib/schemas/food-data";
import {
	ingredientFormSchema,
	type ShownIngredient,
} from "#/lib/schemas/ingredient";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { FoodSuggestions } from "./food-suggestions";

type IngredientValues = z.input<typeof ingredientFormSchema>;
type IngredientId = ShownIngredient["_id"];

export const emptyIngredient: IngredientValues = emptyFood;

type FoodLink = {
	food: SuggestedFood | undefined;
	onChange: (food: SuggestedFood | undefined) => void;
};

/**
 * For creating an ingredient and for changing one, which is `editing`. With a `foodLink`,
 * it suggests foods, and says which one was picked.
 */
export const IngredientForm = withForm({
	defaultValues: emptyIngredient,
	props: {
		editing: undefined as IngredientId | undefined,
		foodLink: undefined as FoodLink | undefined,
	},
	render: ({ form, editing, foodLink }) => {
		/** Fills in the name, and every other field that is still empty. */
		function pickFood(food: SuggestedFood | undefined) {
			foodLink?.onChange(food);
			if (!food) return;
			const filled = z.encode(ingredientFormSchema, food);
			for (const name of typedKeys(filled)) {
				const { data, success } = ingredientFormSchema.shape[name].safeParse(
					form.state.values[name],
				);
				const isEmpty = success
					? data === undefined
					: form.state.values[name] == null;
				if (name === "name" || isEmpty) {
					form.setFieldValue(name, filled[name]);
				}
			}
		}

		return (
			<FormRoot form={form}>
				<FoodFields
					form={form}
					fields={foodFieldNames}
					belowName={
						<form.Subscribe selector={(state) => state.values.name}>
							{(name) => (
								<>
									<ExistingIngredient
										names={Object.values(name ?? {})}
										except={editing}
									/>
									{foodLink && (
										<FoodSuggestions
											text={pickLanguage(name, getLocale())?.value ?? ""}
											food={foodLink.food}
											onPick={pickFood}
										/>
									)}
								</>
							)}
						</form.Subscribe>
					}
				/>
				<form.AppField name="photo">
					{(field) => <field.PhotoField label={m.photo()} />}
				</form.AppField>
				<FieldSet>
					<FieldLegend variant="label">{m.ingredient_origin()}</FieldLegend>
					<form.AppField
						name="partOf.ingredientId"
						listeners={{
							onChange: ({ value }) => {
								if (!value) form.setFieldValue("partOf", undefined);
							},
						}}
					>
						{(field) => (
							<field.IngredientField
								label={m.ingredient_part_of()}
								description={m.ingredient_part_of_hint()}
								except={editing}
							/>
						)}
					</form.AppField>
					<form.Subscribe
						selector={(state) => !!state.values.partOf?.ingredientId}
					>
						{(hasWhole) =>
							hasWhole && (
								<form.AppField name="partOf.gramsPerWhole">
									{(field) => (
										<field.TextField
											inputMode="decimal"
											autoComplete="off"
											label={m.ingredient_grams_per_whole()}
										/>
									)}
								</form.AppField>
							)
						}
					</form.Subscribe>
				</FieldSet>
				<FieldSet>
					<FieldLegend variant="label">{m.scaling()}</FieldLegend>
					<form.Subscribe selector={(state) => state.values.category}>
						{(category) => (
							<form.AppField name="scaling">
								{(field) => (
									<field.ChoiceField
										label={m.scaling_label()}
										description={m.scaling_hint()}
										choices={scalingSchema.options}
										labels={scalingLabels}
										icons={scalingIcons}
										fallback={scalingOf({ category: category ?? undefined })}
									/>
								)}
							</form.AppField>
						)}
					</form.Subscribe>
					<form.AppField name="isWholeOnly">
						{(field) => (
							<field.SwitchField
								label={m.ingredient_whole_only()}
								description={m.ingredient_whole_only_hint()}
							/>
						)}
					</form.AppField>
				</FieldSet>
				<form.AppField name="notes">
					{(field) => (
						<field.LocalizedField label={m.ingredient_notes()}>
							{(input) => <field.RichTextField {...input} size="small" />}
						</field.LocalizedField>
					)}
				</form.AppField>
				<form.SubmitButton>{m.save()}</form.SubmitButton>
			</FormRoot>
		);
	},
});

/** Points to an ingredient that already has the name someone is typing. */
function ExistingIngredient({
	names,
	except,
}: {
	names: string[];
	except: IngredientId | undefined;
}) {
	const workspace = useWorkspace();
	const localize = useLocalized();
	const typed = names.map((name) => name.trim()).filter(Boolean);
	const [searched] = useDebounceValue(typed, 300, {
		equalityFn: (a, b) => a.join() === b.join(),
	});
	const { data: existing } = useQuery(
		convexQuery(
			api.ingredients.find,
			searched.length > 0
				? { workspaceId: workspace._id, names: searched, except }
				: "skip",
		),
	);
	const name = localize(existing?.name);

	return (
		<output className="empty:hidden">
			{existing && name && (
				<p className="rounded-lg bg-muted px-3 py-2 text-sm">
					{m.ingredient_exists()}{" "}
					<Link
						{...ingredientLink(workspace, existing)}
						lang={name.language}
						className="font-medium text-primary underline underline-offset-4"
					>
						{name.value}
					</Link>
				</p>
			)}
		</output>
	);
}
