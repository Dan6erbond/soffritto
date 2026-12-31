import { useSelector } from "@tanstack/react-form";
import { Heading, X } from "lucide-react";
import { useState } from "react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { FormField } from "#/components/form/form-field";
import { withForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { isWaiting } from "#/lib/recipes/minutes";
import { stepKindIcons, stepKindLabels } from "#/lib/recipes/step-kinds";
import { stepKindSchema } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";
import { StepMentions } from "./step-mentions";
import { StepUses } from "./step-uses";

/** What someone does in one step. Only the text matters, the rest is on the side. */
export const StepFields = withForm({
	defaultValues: recipeInput,
	props: {
		index: 0,
		autoFocus: false,
		remove: () => {},
		onPasteText: (_text: string): string | undefined => undefined,
	},
	render: function Render({ form, index, autoFocus, remove, onPasteText }) {
		const [wantsTitle, setWantsTitle] = useState(false);
		const isTitled = useSelector(
			form.store,
			({ values }) => !!values.steps[index]?.title,
		);
		/** Only a time in which someone would be busy otherwise can be hands-off. */
		const canBeHandsOff = useSelector(form.store, ({ values }) => {
			const step = values.steps[index];
			return !!step?.minutes && !isWaiting(step.kind);
		});
		const hasTitle = isTitled || wantsTitle;
		const number = index + 1;

		return (
			<div className="@container flex flex-col gap-3 p-1">
				<div className="flex items-center gap-1">
					<h3 className="mr-auto text-sm font-medium">
						{m.recipe_step({ number })}
					</h3>
					{!hasTitle && (
						<Button
							variant="ghost"
							size="xs"
							className="text-muted-foreground"
							onClick={() => setWantsTitle(true)}
						>
							<Heading />
							{m.recipe_step_title_add()}
						</Button>
					)}
					<IconTooltip label={m.recipe_step_remove({ number })}>
						<Button variant="ghost" size="icon-sm" onClick={remove}>
							<X />
						</Button>
					</IconTooltip>
				</div>
				{hasTitle && (
					<form.AppField name={`steps[${index}].title`}>
						{(field) => (
							<field.LocalizedField label={m.recipe_step_title()}>
								{(input) => (
									<field.TextField
										{...input}
										autoComplete="off"
										autoFocus={wantsTitle}
									/>
								)}
							</field.LocalizedField>
						)}
					</form.AppField>
				)}
				<StepMentions form={form} index={index}>
					<form.AppField name={`steps[${index}].text`}>
						{(field) => (
							<field.LocalizedField label={m.recipe_step_text()}>
								{(input) => (
									<field.RichTextField
										{...input}
										size="small"
										autoFocus={autoFocus}
										onPasteText={onPasteText}
									/>
								)}
							</field.LocalizedField>
						)}
					</form.AppField>
				</StepMentions>
				<StepUses form={form} index={index} />
				<div className="flex flex-wrap items-start gap-3">
					<div className="w-24">
						<form.AppField name={`steps[${index}].minutes`}>
							{(field) => (
								<field.TextField
									label={m.recipe_step_minutes()}
									inputMode="numeric"
									autoComplete="off"
								/>
							)}
						</form.AppField>
					</div>
					<form.AppField name={`steps[${index}].kind`}>
						{(field) => (
							<div className="w-fit">
								<FormField label={m.recipe_step_kind()}>
									{(control) => (
										<ToggleGroup
											{...control}
											variant="outline"
											size="sm"
											className="flex-wrap"
											value={field.state.value ? [field.state.value] : []}
											onValueChange={([next]) =>
												field.handleChange(
													stepKindSchema.options.find((kind) => kind === next),
												)
											}
										>
											{stepKindSchema.options.map((kind) => (
												<ToggleGroupItem
													key={kind}
													value={kind}
													className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
												>
													<MappedIcon
														icons={stepKindIcons}
														value={kind}
														className="hidden @sm:block"
													/>
													{stepKindLabels[kind]()}
												</ToggleGroupItem>
											))}
										</ToggleGroup>
									)}
								</FormField>
							</div>
						)}
					</form.AppField>
				</div>
				{canBeHandsOff && (
					<form.AppField name={`steps[${index}].isHandsOff`}>
						{(field) => (
							<field.SwitchField
								label={m.recipe_step_hands_off()}
								description={m.recipe_step_hands_off_hint()}
							/>
						)}
					</form.AppField>
				)}
			</div>
		);
	},
});
