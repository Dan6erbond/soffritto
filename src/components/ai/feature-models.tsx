import { ChevronDown } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { useAiProviders } from "#/hooks/use-ai-providers";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	aiFeatures,
	hasModel,
	isSameModel,
	modelsFor,
} from "#/lib/ai/features";
import { aiFeatureIcons, aiFeatureLabels } from "#/lib/ai/labels";
import {
	type AiFeature,
	aiFeatureSchema,
	type ModelChoice,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { ModelGroups } from "./model-groups";

/** Turns each AI feature on, by picking its models. */
export function FeatureModels() {
	return (
		<section className="flex flex-col gap-4">
			<div>
				<h2 className="text-xl font-semibold">{m.ai_features()}</h2>
				<p className="text-muted-foreground">{m.ai_features_hint()}</p>
			</div>
			{aiFeatureSchema.options.map((feature) => (
				<FeatureField key={feature} feature={feature} />
			))}
		</section>
	);
}

function FeatureField({ feature }: { feature: AiFeature }) {
	const workspace = useWorkspace();
	const { _id: workspaceId, slug } = workspace;
	const providers = useAiProviders();
	const save = useSave(api.aiProviders.setModels, {
		saved: m.saved,
		optimistic: (queries, { feature, models }) =>
			queries.setQuery(
				api.workspaces.getBySlug,
				{ slug },
				{
					...workspace,
					aiFeatures: {
						...workspace.aiFeatures,
						[feature]: models.length > 0 ? { models } : undefined,
					},
				},
			),
	});
	const pick = (models: ModelChoice[]) =>
		save.mutate({ workspaceId, feature, models });

	const { hasModelMenu } = aiFeatures[feature];
	const available = modelsFor(providers, feature);
	const picked = workspace.aiFeatures?.[feature]?.models ?? [];
	const off =
		available.length > 0 ? m.ai_feature_off() : m.ai_feature_no_model();
	const keyOf = ({ providerId, model }: ModelChoice) =>
		`${providerId} ${model}`;

	return (
		<Field>
			<FieldLabel htmlFor={`feature-${feature}`}>
				<MappedIcon icons={aiFeatureIcons} value={feature} />
				{aiFeatureLabels[feature]()}
			</FieldLabel>
			<DropdownMenu>
				<DropdownMenuTrigger
					disabled={available.length === 0}
					render={
						<Button
							id={`feature-${feature}`}
							variant="outline"
							className="w-full justify-between font-normal"
						/>
					}
				>
					<span className="truncate">
						{picked.map(({ model }) => model).join(", ") || off}
					</span>
					<ChevronDown />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start">
					{hasModelMenu ? (
						<ModelGroups models={available}>
							{({ providerId, model }) => {
								const choice = { providerId, model };
								return (
									<DropdownMenuCheckboxItem
										key={keyOf(choice)}
										checked={hasModel(picked, choice)}
										onCheckedChange={(isPicked) =>
											pick(
												isPicked
													? [...picked, choice]
													: picked.filter(
															(other) => !isSameModel(other, choice),
														),
											)
										}
									>
										<span className="wrap-anywhere">{model}</span>
									</DropdownMenuCheckboxItem>
								);
							}}
						</ModelGroups>
					) : (
						<DropdownMenuRadioGroup value={picked[0] ? keyOf(picked[0]) : ""}>
							<DropdownMenuRadioItem
								value=""
								closeOnClick
								onClick={() => pick([])}
							>
								{off}
							</DropdownMenuRadioItem>
							<DropdownMenuSeparator />
							<ModelGroups models={available}>
								{({ providerId, model }) => {
									const choice = { providerId, model };
									return (
										<DropdownMenuRadioItem
											key={keyOf(choice)}
											value={keyOf(choice)}
											closeOnClick
											onClick={() => pick([choice])}
										>
											<span className="wrap-anywhere">{model}</span>
										</DropdownMenuRadioItem>
									);
								}}
							</ModelGroups>
						</DropdownMenuRadioGroup>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			{hasModelMenu && available.length > 1 && (
				<FieldDescription>{m.ai_feature_several()}</FieldDescription>
			)}
		</Field>
	);
}
