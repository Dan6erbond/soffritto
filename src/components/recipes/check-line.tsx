import { Check, CircleQuestionMark } from "lucide-react";
import { withForm } from "#/components/form/use-app-form";
import { PopoverSheet } from "#/components/popover-sheet";
import { Button } from "#/components/ui/button";
import { FieldDescription } from "#/components/ui/field";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";

/** Marks a line of an imported recipe whose ingredient is only a guess. */
export const CheckLineBadge = withForm({
	defaultValues: recipeInput,
	props: { index: 0 },
	render: ({ form, index }) => (
		<form.Subscribe selector={({ values }) => values.lines[index]?.check}>
			{(check) =>
				check && (
					<PopoverSheet
						title={m.recipe_line_check_title()}
						trigger={
							<Button variant="outline" size="xs">
								<CircleQuestionMark />
								{m.recipe_line_check()}
							</Button>
						}
					>
						<FieldDescription>
							{m.recipe_line_check_hint({ line: check })}
						</FieldDescription>
						<Button
							size="sm"
							className="self-start"
							onClick={() =>
								form.setFieldValue(`lines[${index}].check`, undefined)
							}
						>
							<Check />
							{m.recipe_line_check_confirm()}
						</Button>
					</PopoverSheet>
				)
			}
		</form.Subscribe>
	),
});
