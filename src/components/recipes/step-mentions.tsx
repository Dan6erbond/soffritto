import { type ReactNode, useContext, useMemo, useState } from "react";
import { withForm } from "#/components/form/use-app-form";
import {
	type LocalMentions,
	LocalMentionsContext,
} from "#/components/rich-text/local-mentions";
import { useLocalized } from "#/hooks/use-localized";
import { foldText } from "#/lib/fold-text";
import { foodSearchText } from "#/lib/food";
import { generateId } from "#/lib/id";
import { recipeInput } from "./empty-recipe";
import { USE_MENTION, useRecipeParts } from "./recipe-parts";

/** Lets the text of a step mention the lines of the recipe. The step then uses them. */
export const StepMentions = withForm({
	defaultValues: recipeInput,
	props: { index: 0, children: undefined as ReactNode },
	render: function Render({ form, index, children }) {
		const local = useContext(LocalMentionsContext);
		const localize = useLocalized();
		const { parts } = useRecipeParts();
		/** The id that the use of each line gets if someone mentions it. */
		const [newIds] = useState(() => new Map<string, string>());

		const mentions = useMemo((): LocalMentions | undefined => {
			const usesOfStep = () => form.state.values.steps[index]?.uses ?? [];
			const newIdOf = (lineId: string) => {
				const id = newIds.get(lineId) ?? generateId();
				newIds.set(lineId, id);
				return id;
			};
			return (
				local && {
					...local,
					offer: (text) =>
						parts
							.filter(({ food }) =>
								foldText(foodSearchText(food)).includes(foldText(text)),
							)
							.map(({ id, food, ingredientId }) => ({
								value: localize(food.name)?.value ?? "",
								kind: USE_MENTION,
								id:
									usesOfStep().find(({ lineId }) => lineId === id)?.id ??
									newIdOf(id),
								record: ingredientId,
							})),
					onPick: (id) => {
						const [lineId] =
							[...newIds].find(([, newId]) => newId === id) ?? [];
						const uses = usesOfStep();
						if (!lineId || uses.some((use) => use.id === id)) return;
						newIds.delete(lineId);
						const line = form.state.values.lines.find(
							(line) => line.id === lineId,
						);
						const amount = { value: "", unit: line?.amount.unit ?? "g" };
						form.setFieldValue(`steps[${index}].uses`, [
							...uses,
							{ id, lineId, amount, note: undefined },
						]);
					},
				}
			);
		}, [form, index, local, localize, newIds, parts]);

		return (
			<LocalMentionsContext value={mentions}>{children}</LocalMentionsContext>
		);
	},
});
