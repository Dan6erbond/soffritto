import { Plus } from "lucide-react";
import { useState } from "react";
import { useFormLanguage } from "#/components/form/form-language";
import { withForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import { FieldDescription } from "#/components/ui/field";
import { readSteps } from "#/lib/recipes/read-steps";
import type { StepInput } from "#/lib/schemas/recipe-form";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { AutoSort } from "./auto-sort";
import { emptyStep, recipeInput } from "./empty-recipe";
import { StepFields } from "./step-fields";

export const StepList = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const language = useFormLanguage()?.language ?? getLocale();
		/** The step that someone just added, to go on typing in. */
		const [added, setAdded] = useState<string>();

		/** Pasted paragraphs after the first one become steps of their own. */
		function paste(text: string, index: number) {
			const [first, ...others] = readSteps(text);
			if (others.length === 0) return undefined;
			const steps = others.map((text) =>
				emptyStep({ [language]: plainToRichText(text) }),
			);
			form.setFieldValue("steps", (current) => [
				...current.slice(0, index + 1),
				...steps,
				...current.slice(index + 1),
			]);
			return first;
		}

		return (
			<>
				<form.AppField name="steps" mode="array">
					{(field) => (
						<field.SortedListField
							label={m.recipe_steps()}
							getLabel={(_step: StepInput, index) =>
								m.recipe_step({ number: index + 1 })
							}
						>
							{({ id, index, remove }) => (
								<StepFields
									form={form}
									index={index}
									autoFocus={id === added}
									remove={remove}
									onPasteText={(text) => paste(text, index)}
								/>
							)}
						</field.SortedListField>
					)}
				</form.AppField>
				<div className="flex flex-wrap gap-2">
					<Button
						variant="outline"
						onClick={() => {
							const step = emptyStep();
							form.setFieldValue("steps", (current) => [...current, step]);
							setAdded(step.id);
						}}
					>
						<Plus />
						{m.recipe_step_add()}
					</Button>
					<AutoSort form={form} />
				</div>
				<FieldDescription>{m.recipe_steps_hint()}</FieldDescription>
			</>
		);
	},
});
