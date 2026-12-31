import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ConnectionForm } from "#/components/ai/connection-form";
import { ModelsForm } from "#/components/ai/models-form";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { StretchedLink } from "#/components/lists/stretched-link";
import { RouteDrawer } from "#/components/route-drawer";
import { buttonVariants } from "#/components/ui/button";
import {
	Item,
	ItemContent,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { useSaveAction } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { suggestedModels } from "#/lib/ai/model-input";
import { aiProviderIcons, aiProviders } from "#/lib/ai/providers";
import { aiLink, newAiProviderLink } from "#/lib/links";
import {
	type AiConnection,
	type AiProviderType,
	type AvailableModel,
	aiModelsFormSchema,
	aiProviderTypeSchema,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/settings/ai/add")({
	validateSearch: z.object({
		type: aiProviderTypeSchema.optional().catch(undefined),
	}),
	loader: () => ({ crumb: m.ai_provider_add() }),
	component: AddProvider,
});

function AddProvider() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { type } = Route.useSearch();

	return (
		<RouteDrawer
			title={
				type
					? m.ai_provider_add_type({ provider: aiProviders[type].name })
					: m.ai_provider_add()
			}
			leave={() => navigate({ ...aiLink(workspace), replace: true })}
		>
			{type ? <NewProvider key={type} type={type} /> : <TypeList />}
		</RouteDrawer>
	);
}

function TypeList() {
	const workspace = useWorkspace();
	return (
		<ItemGroup aria-label={m.ai_providers()} className="gap-2">
			{aiProviderTypeSchema.options.map((type) => (
				<Item
					key={type}
					role="listitem"
					variant="outline"
					className="relative hover:bg-muted/50"
				>
					<ItemMedia variant="icon">
						<MappedIcon icons={aiProviderIcons} value={type} />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>
							<StretchedLink {...newAiProviderLink(workspace, type)} replace>
								{aiProviders[type].name}
							</StretchedLink>
						</ItemTitle>
					</ItemContent>
				</Item>
			))}
		</ItemGroup>
	);
}

/** Asks for the key first, because the models come from the provider. */
function NewProvider({ type }: { type: AiProviderType }) {
	const workspace = useWorkspace();
	const [found, setFound] = useState<{
		connection: AiConnection;
		available: AvailableModel[] | null;
	}>();
	const listModels = useSaveAction(api.aiProviders.listModels);

	if (found) return <NewModels type={type} {...found} />;
	return (
		<>
			<Link
				{...newAiProviderLink(workspace)}
				replace
				className={buttonVariants({
					variant: "ghost",
					size: "sm",
					className: "self-start",
				})}
			>
				<ArrowLeft />
				{m.ai_provider_other()}
			</Link>
			<ConnectionForm
				type={type}
				submit={m.ai_connect()}
				onSubmit={async (connection) => {
					const available = await listModels.mutateAsync({
						workspaceId: workspace._id,
						connection,
					});
					setFound({ connection, available });
				}}
			/>
		</>
	);
}

function NewModels({
	type,
	connection,
	available,
}: {
	type: AiProviderType;
	connection: AiConnection;
	available: AvailableModel[] | null;
}) {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const create = useSaveAction(api.aiProviders.create, {
		saved: m.ai_provider_added,
	});
	const [defaultValues] = useState(
		(): z.input<typeof aiModelsFormSchema> => ({
			name: aiProviders[type].name,
			models: suggestedModels(type, available ?? []),
		}),
	);
	const form = useAppForm({
		defaultValues,
		validators: { onChange: aiModelsFormSchema },
		onSubmit: parsedSubmit(aiModelsFormSchema, async (values) => {
			await create.mutateAsync({
				workspaceId: workspace._id,
				connection,
				...values,
			});
			await navigate({ ...aiLink(workspace), replace: true });
		}),
	});

	return (
		<ModelsForm
			form={form}
			type={type}
			available={available}
			status={
				!available && <p className="text-sm">{m.ai_models_unavailable()}</p>
			}
		/>
	);
}
