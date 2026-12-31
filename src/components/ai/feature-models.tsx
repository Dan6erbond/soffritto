import { MappedIcon } from "#/components/choices/mapped-icon";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useAiProviders } from "#/hooks/use-ai-providers";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { aiFeatures, isSameModel, modelsFor } from "#/lib/ai/features";
import { aiFeatureIcons, aiFeatureLabels } from "#/lib/ai/labels";
import {
	type AiFeature,
	aiFeatureSchema,
	type ModelChoice,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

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

	const labelOf = ({ providerId, model }: ModelChoice) => {
		const provider = providers.find(({ _id }) => _id === providerId);
		return provider ? `${model} · ${provider.name}` : model;
	};
	const { hasModelMenu } = aiFeatures[feature];
	const available = modelsFor(providers, feature);
	const picked = workspace.aiFeatures?.[feature]?.models ?? [];
	const off =
		available.length > 0 ? m.ai_feature_off() : m.ai_feature_no_model();

	const content = (
		<>
			<SelectTrigger id={`feature-${feature}`} className="w-full">
				<SelectValue>
					{picked.length > 0 ? picked.map(labelOf).join(", ") : off}
				</SelectValue>
			</SelectTrigger>
			<SelectContent>
				{!hasModelMenu && <SelectItem value={null}>{off}</SelectItem>}
				{available.map((choice) => (
					<SelectItem key={labelOf(choice)} value={choice}>
						{labelOf(choice)}
					</SelectItem>
				))}
			</SelectContent>
		</>
	);
	const props = {
		disabled: available.length === 0,
		isItemEqualToValue: (a: ModelChoice | null, b: ModelChoice | null) =>
			a === b || (!!a && !!b && isSameModel(a, b)),
	};

	return (
		<Field>
			<FieldLabel htmlFor={`feature-${feature}`}>
				<MappedIcon icons={aiFeatureIcons} value={feature} />
				{aiFeatureLabels[feature]()}
			</FieldLabel>
			{hasModelMenu ? (
				<Select {...props} multiple value={picked} onValueChange={pick}>
					{content}
				</Select>
			) : (
				<Select
					{...props}
					value={picked[0] ?? null}
					onValueChange={(choice: ModelChoice | null) =>
						pick(choice ? [choice] : [])
					}
				>
					{content}
				</Select>
			)}
			{hasModelMenu && available.length > 1 && (
				<FieldDescription>{m.ai_feature_several()}</FieldDescription>
			)}
		</Field>
	);
}
