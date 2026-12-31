import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
} from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { DefaultModels } from "#/components/ai/default-models";
import { ProviderList } from "#/components/ai/provider-list";
import { Page } from "#/components/page";
import { buttonVariants } from "#/components/ui/button";
import { aiProvidersQuery, useAiProviders } from "#/hooks/use-ai-providers";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	behindDrawer,
	newAiProviderLink,
	workspaceSettingsLink,
} from "#/lib/links";
import { can } from "#/lib/permissions";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/settings/ai")({
	beforeLoad: ({ context: { workspace } }) => {
		if (!can(workspace.role, "ai.manage")) {
			throw redirect(workspaceSettingsLink(workspace));
		}
	},
	loader: async ({ context: { queryClient, workspace } }) => {
		await queryClient.ensureQueryData(aiProvidersQuery(workspace));
		return { crumb: m.ai_title() };
	},
	component: AiSettings,
});

function AiSettings() {
	const workspace = useWorkspace();
	const hasProviders = useAiProviders().length > 0;

	return (
		<Page
			title={m.ai_title()}
			actions={
				<Link
					{...newAiProviderLink(workspace)}
					resetScroll={behindDrawer.resetScroll}
					className={buttonVariants()}
				>
					<Plus />
					{m.ai_provider_add()}
				</Link>
			}
		>
			<p className="text-muted-foreground">{m.ai_help()}</p>
			<ProviderList />
			{hasProviders && <DefaultModels />}
			<Outlet />
		</Page>
	);
}
