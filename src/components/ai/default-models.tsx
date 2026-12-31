import { MappedIcon } from "#/components/choices/mapped-icon";
import { Field, FieldLabel } from "#/components/ui/field";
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
import { automaticModel, isSameModel, modelsFor } from "#/lib/ai/default-model";
import { aiTaskIcons, aiTaskLabels } from "#/lib/ai/labels";
import {
	type AiTask,
	aiTaskSchema,
	type ModelChoice,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** The model that each task uses if nobody picks another one. */
export function DefaultModels() {
	return (
		<section className="flex flex-col gap-4">
			<div>
				<h2 className="text-xl font-semibold">{m.ai_defaults()}</h2>
				<p className="text-muted-foreground">{m.ai_defaults_hint()}</p>
			</div>
			{aiTaskSchema.options.map((task) => (
				<DefaultModel key={task} task={task} />
			))}
		</section>
	);
}

function DefaultModel({ task }: { task: AiTask }) {
	const workspace = useWorkspace();
	const { _id: workspaceId, slug, aiDefaults = {} } = workspace;
	const providers = useAiProviders();
	const save = useSave(api.aiProviders.setDefault, {
		saved: m.saved,
		optimistic: (queries, { task, choice }) =>
			queries.setQuery(
				api.workspaces.getBySlug,
				{ slug },
				{
					...workspace,
					aiDefaults: { ...aiDefaults, [task]: choice ?? undefined },
				},
			),
	});

	const labelOf = ({ providerId, model }: ModelChoice) => {
		const provider = providers.find(({ _id }) => _id === providerId);
		return provider ? `${model} · ${provider.name}` : model;
	};
	const allowed = modelsFor(providers, task);
	const automatic = automaticModel(providers, aiDefaults, task);
	const chosen = aiDefaults[task];
	const items = [
		{
			value: null,
			label: automatic
				? m.ai_default_automatic({ model: automatic.model })
				: m.ai_default_none(),
		},
		...allowed.map((choice) => ({ value: choice, label: labelOf(choice) })),
	];

	return (
		<Field>
			<FieldLabel htmlFor={`default-${task}`}>
				<MappedIcon icons={aiTaskIcons} value={task} />
				{aiTaskLabels[task]()}
			</FieldLabel>
			<Select
				items={items}
				value={chosen ?? null}
				isItemEqualToValue={(a, b) =>
					a === b || (!!a && !!b && isSameModel(a, b))
				}
				disabled={allowed.length === 0}
				onValueChange={(choice: ModelChoice | null) =>
					save.mutate({ workspaceId, task, choice })
				}
			>
				<SelectTrigger id={`default-${task}`} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map(({ value, label }) => (
						<SelectItem key={label} value={value}>
							{label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</Field>
	);
}
