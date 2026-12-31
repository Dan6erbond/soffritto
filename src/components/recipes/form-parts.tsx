import { convexQuery } from "@convex-dev/react-query";
import { useSelector } from "@tanstack/react-form";
import { useQueries } from "@tanstack/react-query";
import { isEqual, uniq } from "es-toolkit";
import { type ReactNode, useMemo } from "react";
import { withForm } from "#/components/form/use-app-form";
import { useWorkspace } from "#/hooks/use-workspace";
import { foodOfLine } from "#/lib/recipes/typed-line";
import { amountOfUse } from "#/lib/recipes/uses";
import { amountInput } from "#/lib/schemas/common/amount";
import { api } from "#convex/api";
import { recipeInput } from "./empty-recipe";
import { type RecipePart, RecipePartsProvider } from "./recipe-parts";

/** Tells the form what its steps take from its lines, while someone types. */
export const FormParts = withForm({
	defaultValues: recipeInput,
	props: { children: undefined as ReactNode },
	render: function Render({ form, children }) {
		const { _id: workspaceId } = useWorkspace();
		const lines = useSelector(form.store, ({ values }) => values.lines);
		const typedUses = useSelector(
			form.store,
			({ values }) => values.steps.map(({ uses = [] }) => uses),
			{ compare: isEqual },
		);
		const ids = uniq(lines.flatMap(({ ingredient: { id } }) => id ?? []));
		const known = useQueries({
			queries: ids.map((id) =>
				convexQuery(api.ingredients.preview, { workspaceId, id }),
			),
			combine: (results) => results.flatMap(({ data }) => (data ? [data] : [])),
		});

		const parts = useMemo(
			() =>
				lines.map((line): RecipePart => {
					const { id, ingredient, amount } = line;
					const found = known.find(({ _id }) => _id === ingredient.id);
					return {
						id,
						ingredientId: ingredient.id,
						food: foodOfLine(line, found),
						amount: amountInput.safeParse(amount).data,
					};
				}),
			[lines, known],
		);
		const steps = useMemo(
			() =>
				typedUses.map((uses) => ({
					uses: uses.map(({ id, lineId, amount }) => ({
						id,
						lineId,
						amount: amountOfUse(
							amountInput.safeParse(amount).data,
							parts.find((part) => part.id === lineId),
						),
					})),
				})),
			[typedUses, parts],
		);

		return (
			<RecipePartsProvider parts={parts} steps={steps}>
				{children}
			</RecipePartsProvider>
		);
	},
});
