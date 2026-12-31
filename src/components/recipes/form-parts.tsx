import { useSelector } from "@tanstack/react-form";
import { useQueries } from "@tanstack/react-query";
import { isEqual, uniqBy } from "es-toolkit";
import { type ReactNode, useMemo } from "react";
import { withForm } from "#/components/form/use-app-form";
import { useWorkspace } from "#/hooks/use-workspace";
import { foodOfLine } from "#/lib/recipes/typed-line";
import { amountOfUse } from "#/lib/recipes/uses";
import { amountInput } from "#/lib/schemas/common/amount";
import { recipeInput } from "./empty-recipe";
import { foodOfItem, itemQuery } from "./item-food";
import { type RecipePart, RecipePartsProvider } from "./recipe-parts";

/** Tells the form what its steps take from its lines, while someone types. */
export const FormParts = withForm({
	defaultValues: recipeInput,
	props: {
		recipeId: undefined as string | undefined,
		children: undefined as ReactNode,
	},
	render: function Render({ form, recipeId, children }) {
		const workspace = useWorkspace();
		const lines = useSelector(form.store, ({ values }) => values.lines);
		const typedUses = useSelector(
			form.store,
			({ values }) => values.steps.map(({ uses = [] }) => uses),
			{ compare: isEqual },
		);
		const entities = uniqBy(
			lines.flatMap(({ item: { kind, id } }) => (id ? [{ kind, id }] : [])),
			({ id }) => id,
		);
		const known = useQueries({
			queries: entities.map((entity) => itemQuery(workspace, entity)),
			combine: (results) => results.flatMap(({ data }) => (data ? [data] : [])),
		});

		const parts = useMemo(
			() =>
				lines.map((line): RecipePart => {
					const {
						id,
						amount,
						item: { kind, id: itemId },
					} = line;
					const found = known.find(({ _id }) => _id === itemId);
					return {
						id,
						entity: itemId ? { kind, id: itemId } : undefined,
						food: foodOfLine(line, foodOfItem({ kind }, found)),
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
			<RecipePartsProvider recipeId={recipeId} parts={parts} steps={steps}>
				{children}
			</RecipePartsProvider>
		);
	},
});
