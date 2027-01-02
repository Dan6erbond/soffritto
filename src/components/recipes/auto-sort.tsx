import { useSelector } from "@tanstack/react-form";
import { ListTree, Redo2, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { withForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import { namesOf } from "#/lib/food";
import {
	type AssignedUses,
	addUses,
	assignUses,
	stepTexts,
	takeUses,
} from "#/lib/recipes/assign-uses";
import { suggestUses } from "#/lib/recipes/suggest-uses";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";
import { useRecipeParts } from "./recipe-parts";

/**
 * Gives the ingredients that no step uses yet to the steps that name them. What it did
 * can be taken back and put in again as often as someone likes, to compare.
 */
export const AutoSort = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const { parts, isUsed } = useRecipeParts();
		const [assigned, setAssigned] = useState<AssignedUses>([]);
		const isSorted = useSelector(form.store, ({ values }) => {
			const ids = new Set(assigned.map(({ use }) => use.id));
			return values.steps.some(({ uses }) =>
				uses?.some(({ id }) => ids.has(id)),
			);
		});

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
			const count = new Set(added.map(({ use }) => use.lineId)).size;
			if (count === 0) {
				toast.info(m.recipe_auto_sort_none());
				return;
			}
			form.setFieldValue("steps", steps);
			setAssigned(added);
			toast.success(m.recipe_auto_sort_done({ count }));
		}

		function undo() {
			const { steps, taken } = takeUses(form.state.values.steps, assigned);
			setAssigned(taken);
			form.setFieldValue("steps", steps);
		}

		function redo() {
			const { steps, lines } = form.state.values;
			form.setFieldValue("steps", addUses(steps, assigned, lines));
		}

		return (
			<>
				{parts.some(({ id }) => !isUsed(id)) && (
					<Button variant="outline" onClick={sort}>
						<ListTree />
						{m.recipe_auto_sort()}
					</Button>
				)}
				{assigned.length > 0 && (
					<Button variant="ghost" onClick={isSorted ? undo : redo}>
						{isSorted ? <Undo2 /> : <Redo2 />}
						{isSorted ? m.recipe_auto_sort_undo() : m.recipe_auto_sort_redo()}
					</Button>
				)}
			</>
		);
	},
});
