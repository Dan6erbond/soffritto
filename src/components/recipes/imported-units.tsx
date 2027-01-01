import { useState } from "react";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { AmountText } from "#/components/foods/amount-text";
import { withForm } from "#/components/form/use-app-form";
import { BeforeAfter } from "#/components/history/marks";
import { useLocalized } from "#/hooks/use-localized";
import {
	type ImportedRecipe,
	switchVersion,
	type UnitVersion,
} from "#/lib/recipes/from-draft";
import { amountInput } from "#/lib/schemas/common/amount";
import type { Entity } from "#/lib/schemas/entity";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";

type Shown = keyof NonNullable<ImportedRecipe["versions"]>;

const versionLabels: Record<Shown, () => string> = {
	converted: m.recipe_units_converted,
	original: m.recipe_units_original,
};

function LineAmount({ line }: { line: LineInput }) {
	const amount = amountInput.safeParse(line.amount).data;
	return amount && <AmountText amount={amount} />;
}

/** Shows which amounts of an imported recipe were converted, and switches them back. */
export const ImportedUnits = withForm({
	defaultValues: recipeInput,
	props: {
		versions: {} as Record<Shown, UnitVersion>,
		temperatures: [] as ImportedRecipe["temperatures"],
	},
	render: function Render({ form, versions, temperatures }) {
		const localize = useLocalized();
		const [shown, setShown] = useState<Shown>("converted");
		const { original, converted } = versions;

		function show(next: Shown) {
			const { lines, steps } = switchVersion(
				form.state.values,
				versions[shown],
				versions[next],
			);
			form.setFieldValue("lines", lines);
			form.setFieldValue("steps", steps);
			setShown(next);
		}

		return (
			<div className="flex flex-col gap-3 border-t pt-4 text-sm">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="font-medium">{m.recipe_units_title()}</p>
					<ChoiceToggle
						label={m.recipe_units_title()}
						choices={["converted", "original"]}
						value={shown}
						onValueChange={show}
					>
						{(choice) => versionLabels[choice]()}
					</ChoiceToggle>
				</div>
				<ul className="grid gap-x-6 gap-y-1 @lg:grid-cols-2">
					{original.lines.map((line, index) => {
						const other = converted.lines[index];
						if (line.amount.unit === other.amount.unit) return null;
						const name = localize(line.item.name as Entity["name"]);
						return (
							<li
								key={line.id}
								className="flex flex-wrap items-center justify-between gap-x-2"
							>
								<span lang={name?.language}>{name?.value}</span>
								<BeforeAfter
									before={<LineAmount line={line} />}
									after={<LineAmount line={other} />}
								/>
							</li>
						);
					})}
					{temperatures.map(({ before, after }, index) => (
						<li
							// biome-ignore lint/suspicious/noArrayIndexKey: They never change, and two can be the same.
							key={index}
							className="flex flex-wrap items-center justify-between gap-x-2"
						>
							{m.recipe_units_temperature()}
							<BeforeAfter before={before} after={after} />
						</li>
					))}
				</ul>
				<p className="text-muted-foreground">{m.recipe_units_hint()}</p>
			</div>
		);
	},
});
