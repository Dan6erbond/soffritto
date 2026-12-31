import { ListTree } from "lucide-react";
import { toast } from "sonner";
import { withForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import { namesOf } from "#/lib/food";
import { assignUses, stepTexts } from "#/lib/recipes/assign-uses";
import { suggestUses } from "#/lib/recipes/suggest-uses";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";
import { useRecipeParts } from "./recipe-parts";

/** Gives the ingredients that no step uses yet to the steps that name them. */
export const AutoSort = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const { parts, isUsed } = useRecipeParts();
		if (parts.every(({ id }) => isUsed(id))) return null;

		function sort() {
			const { steps: before, lines } = form.state.values;
			const suggested = suggestUses(
				before.map((step) => stepTexts(step).join("\n")),
				parts.map(({ id, food }) => ({ id, names: namesOf(food) })),
			);
			const { steps, added } = assignUses(
				before,
				suggested,
				lines.map(({ id, amount }) => ({
					id,
					amount,
					measures: parts.find((part) => part.id === id)?.food.measures,
				})),
			);
			const count = new Set(added.map(({ lineId }) => lineId)).size;
			if (count === 0) {
				toast.info(m.recipe_auto_sort_none());
				return;
			}
			form.setFieldValue("steps", steps);
			const ids = new Set(added.map(({ id }) => id));
			toast.success(m.recipe_auto_sort_done({ count }), {
				action: {
					label: m.undo(),
					// Only what was added goes, so that everything typed since then stays.
					onClick: () =>
						form.setFieldValue("steps", (current) =>
							current.map((step) => ({
								...step,
								uses: step.uses?.filter(({ id }) => !ids.has(id)),
							})),
						),
				},
			});
		}

		return (
			<Button variant="outline" onClick={sort}>
				<ListTree />
				{m.recipe_auto_sort()}
			</Button>
		);
	},
});
