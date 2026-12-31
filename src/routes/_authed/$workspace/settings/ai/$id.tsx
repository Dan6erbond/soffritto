import { createFileRoute, notFound } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ActionButtons } from "#/components/action-buttons";
import { ConnectionForm } from "#/components/ai/connection-form";
import { ModelsForm } from "#/components/ai/models-form";
import { VerifiedBadge } from "#/components/ai/provider-list";
import { useProviderActions } from "#/components/ai/use-provider-actions";
import { errorText } from "#/components/error-text";
import { changedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { RouteDrawer } from "#/components/route-drawer";
import { Button } from "#/components/ui/button";
import {
	aiProvidersQuery,
	useAiProviderCheck,
	useAiProviders,
} from "#/hooks/use-ai-providers";
import { useSave, useSaveAction } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { aiLink } from "#/lib/links";
import {
	aiModelsFormSchema,
	isOwnServer,
	type ListedAiProvider,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/settings/ai/$id")({
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const providers = await queryClient.ensureQueryData(
			aiProvidersQuery(workspace),
		);
		const provider = providers.find(({ _id }) => _id === params.id);
		if (!provider) throw notFound();
		return { crumb: provider.name };
	},
	component: ProviderDrawer,
});

function ProviderDrawer() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { id } = Route.useParams();
	const current = useAiProviders().find(({ _id }) => _id === id);
	// Keeps showing it while the drawer closes after its removal.
	const [opened] = useState(current);
	const provider = current ?? opened;
	const leave = () => navigate({ ...aiLink(workspace), replace: true });

	if (!provider) throw notFound();
	return (
		<RouteDrawer title={provider.name} leave={leave}>
			<EditProvider provider={provider} leave={leave} />
		</RouteDrawer>
	);
}

function EditProvider({
	provider,
	leave,
}: {
	provider: ListedAiProvider;
	leave: () => void;
}) {
	const { _id: workspaceId } = useWorkspace();
	const { _id: providerId, type, baseUrl } = provider;
	const check = useAiProviderCheck(provider);
	const update = useSave(api.aiProviders.update, { saved: m.saved });
	const reconnect = useSaveAction(api.aiProviders.reconnect, {
		saved: m.ai_connection_saved,
	});
	const [isReconnecting, setReconnecting] = useState(false);
	const [defaultValues] = useState(() =>
		z.encode(aiModelsFormSchema, {
			name: provider.name,
			models: provider.models,
		}),
	);
	const form = useAppForm({
		defaultValues,
		validators: { onChange: aiModelsFormSchema },
		onSubmit: changedSubmit(aiModelsFormSchema, async (changes) => {
			await update.mutateAsync({ workspaceId, providerId, ...changes });
			leave();
		}),
	});
	const actions = useProviderActions(provider, { onRemoved: leave });

	return (
		<>
			<div className="flex flex-wrap items-center gap-2">
				<VerifiedBadge provider={provider} />
				<Button
					variant="outline"
					size="sm"
					disabled={check.isFetching}
					onClick={() => check.refetch()}
				>
					<RefreshCw />
					{m.ai_provider_test()}
				</Button>
				<output className="text-sm">
					{check.isFetching
						? m.ai_provider_checking()
						: check.error && (
								<span className="text-destructive">
									{errorText(check.error)}
								</span>
							)}
				</output>
			</div>
			{isReconnecting ? (
				<ConnectionForm
					type={type}
					baseUrl={baseUrl}
					submit={m.save()}
					onSubmit={async (connection) => {
						await reconnect.mutateAsync({
							workspaceId,
							providerId,
							connection,
						});
						setReconnecting(false);
						await check.refetch();
					}}
				/>
			) : (
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={() => setReconnecting(true)}>
						{isOwnServer(type) ? m.ai_connection_change() : m.ai_key_replace()}
					</Button>
					<ActionButtons actions={actions} />
				</div>
			)}
			<ModelsForm
				form={form}
				type={type}
				available={check.data ?? null}
				status={
					check.data === null &&
					!check.isFetching && (
						<p className="text-sm">{m.ai_models_unavailable()}</p>
					)
				}
			/>
		</>
	);
}
