import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { z } from "zod";
import { FormRoot } from "#/components/form/form-root";
import { withForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	aiAbilityIcons,
	aiAbilityLabels,
	aiModelKindIcons,
	aiModelKindLabels,
} from "#/lib/ai/labels";
import { modelInput } from "#/lib/ai/model-input";
import { aiProviders } from "#/lib/ai/providers";
import {
	type AiProviderType,
	type AvailableModel,
	aiAbilitySchema,
	aiModelKindSchema,
	type aiModelsFormSchema,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { ModelPicker } from "./model-picker";

const emptyModels: z.input<typeof aiModelsFormSchema> = {
	name: "",
	models: [],
};

/** The name of a provider, and which of its models the workspace can use. */
export const ModelsForm = withForm({
	defaultValues: emptyModels,
	props: {
		type: "openai" as AiProviderType,
		/** Null if the provider has no list. */
		available: null as AvailableModel[] | null,
		/** Said above the models, such as why there is no list. */
		status: undefined as ReactNode,
	},
	render: ({ form, type, available, status }) => {
		// What the provider lists is known, but not what someone typed in.
		const isKindUnknown = (id: string) =>
			aiProviders[type].canTranscribe &&
			!available?.some((model) => model.id === id);
		return (
			<FormRoot form={form}>
				<form.AppField name="name">
					{(field) => (
						<field.TextField label={m.ai_provider_name()} autoComplete="off" />
					)}
				</form.AppField>
				{status}
				<form.AppField name="models">
					{(field) => {
						const models = field.state.value;
						return (
							<>
								{/* First, so that the list stays where it is while someone picks. */}
								<ModelPicker
									available={(available ?? []).filter(
										({ id }) => !models.some((model) => model.id === id),
									)}
									onPick={(model) => {
										if (models.some(({ id }) => id === model.id)) return;
										field.pushValue(modelInput(type, model));
									}}
								/>
								{models.map(({ id, kind }, index) => (
									<fieldset
										key={id}
										aria-label={id}
										className="relative flex flex-col gap-4 rounded-lg border p-3"
									>
										<p className="pr-8 font-medium wrap-anywhere">{id}</p>
										{isKindUnknown(id) && (
											<form.AppField name={`models[${index}].kind`}>
												{(kindField) => (
													<kindField.ChoiceField
														label={m.ai_model_kind()}
														choices={aiModelKindSchema.options}
														labels={aiModelKindLabels}
														icons={aiModelKindIcons}
													/>
												)}
											</form.AppField>
										)}
										{kind !== "transcription" && (
											<>
												<form.AppField name={`models[${index}].abilities`}>
													{(abilities) => (
														<abilities.ChoicesField
															label={m.ai_model_abilities()}
															description={
																aiProviders[type].convertsPdfs
																	? m.ai_model_abilities_hint_pdfs()
																	: m.ai_model_abilities_hint()
															}
															choices={aiAbilitySchema.options.filter(
																(ability) =>
																	ability !== "search" ||
																	aiProviders[type].canSearch,
															)}
															labels={aiAbilityLabels}
															icons={aiAbilityIcons}
														/>
													)}
												</form.AppField>
												<form.AppField name={`models[${index}].contextWindow`}>
													{(tokens) => (
														<tokens.TextField
															inputMode="numeric"
															autoComplete="off"
															label={m.ai_model_context()}
															description={
																type === "ollama"
																	? m.ai_model_context_ollama()
																	: undefined
															}
														/>
													)}
												</form.AppField>
											</>
										)}
										<IconTooltip label={m.ai_model_remove({ model: id })}>
											<Button
												variant="ghost"
												size="icon-sm"
												className="absolute top-1 right-1"
												onClick={() => field.removeValue(index)}
											>
												<X />
											</Button>
										</IconTooltip>
									</fieldset>
								))}
							</>
						);
					}}
				</form.AppField>
				<form.SubmitButton>{m.save()}</form.SubmitButton>
			</FormRoot>
		);
	},
});
