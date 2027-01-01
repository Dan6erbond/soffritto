import { useFormLanguage } from "#/components/form/form-language";
import { withForm } from "#/components/form/use-app-form";
import { useIngredientMatches } from "#/hooks/use-ingredient-matches";
import { useLocalized } from "#/hooks/use-localized";
import { generateId } from "#/lib/id";
import { readLine } from "#/lib/recipes/read-line";
import { typedLine } from "#/lib/recipes/typed-line";
import type { Entity } from "#/lib/schemas/entity";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { recipeInput } from "./empty-recipe";
import { LineFields } from "./line-fields";
import { QuickLine } from "./quick-line";

/** The ingredients of a recipe, and the line that adds more of them. */
export const IngredientLines = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const localize = useLocalized();
		const language = useFormLanguage()?.language ?? getLocale();
		const findIngredients = useIngredientMatches();

		async function add(texts: string[]) {
			const read = texts.map((text) => ({
				id: generateId(),
				line: readLine(text),
			}));
			const added = read.map(({ id, line }) =>
				typedLine(line, { id, language }),
			);
			// At once, so that nobody has to wait before typing the next one.
			form.setFieldValue("lines", (lines) => [...lines, ...added]);

			const matches = await findIngredients(
				read.flatMap(({ line: { name, split } }) =>
					split ? [name, split.name] : [name],
				),
			);
			form.setFieldValue("lines", (lines) =>
				lines.map((current) => {
					// Not there if someone has changed the line in the meantime.
					const index = added.indexOf(current);
					if (index === -1) return current;
					const { id, line } = read[index];
					return typedLine(line, {
						id,
						language,
						matches: {
							whole: matches.get(line.name),
							split: line.split && matches.get(line.split.name),
						},
					});
				}),
			);
		}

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
							{({ index, remove }) => (
								<LineFields form={form} index={index} remove={remove} />
							)}
						</field.SortedListField>
					)}
				</form.AppField>
				<QuickLine onAdd={(texts) => void add(texts)} />
			</>
		);
	},
});
