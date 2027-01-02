import { createFileRoute, useRouter } from "@tanstack/react-router";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { FormRoot } from "#/components/form/form-root";
import { changedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { LeaveWorkspace } from "#/components/members/leave-workspace";
import { Page } from "#/components/page";
import { CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { ImportTagsSetting } from "#/components/workspaces/import-tags-setting";
import { MeasureRegionSetting } from "#/components/workspaces/measure-region-setting";
import { WorkspaceFields } from "#/components/workspaces/workspace-fields";
import { membersQuery } from "#/hooks/use-members";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { aiLink, categoriesLink, membersLink } from "#/lib/links";
import { can } from "#/lib/permissions";
import { createWorkspaceSchema } from "#/lib/schemas/workspace";
import { roleIcons, roleLabels } from "#/lib/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/settings/")({
	loader: async ({ context: { queryClient, workspace } }) => {
		await queryClient.ensureQueryData(membersQuery(workspace));
	},
	component: Settings,
});

function Settings() {
	const workspace = useWorkspace();

	return (
		<Page title={m.settings_title()}>
			<p className="flex items-center gap-2 text-sm text-muted-foreground">
				{m.workspace_your_role()}
				<MappedBadge
					labels={roleLabels}
					icons={roleIcons}
					value={workspace.role}
				/>
			</p>
			<LinkCard>
				<CardHeader>
					<CardTitle>
						<StretchedLink {...membersLink(workspace)}>
							{m.members_title()}
						</StretchedLink>
					</CardTitle>
					<CardDescription>{m.members_hint()}</CardDescription>
				</CardHeader>
			</LinkCard>
			<LinkCard>
				<CardHeader>
					<CardTitle>
						<StretchedLink {...categoriesLink(workspace)}>
							{m.categories_title()}
						</StretchedLink>
					</CardTitle>
					<CardDescription>{m.categories_hint()}</CardDescription>
				</CardHeader>
			</LinkCard>
			{can(workspace.role, "ai.manage") && (
				<LinkCard>
					<CardHeader>
						<CardTitle>
							<StretchedLink {...aiLink(workspace)}>
								{m.ai_title()}
							</StretchedLink>
						</CardTitle>
						<CardDescription>{m.ai_hint()}</CardDescription>
					</CardHeader>
				</LinkCard>
			)}
			<MeasureRegionSetting />
			<ImportTagsSetting />
			<LeaveWorkspace />
			{can(workspace.role, "workspace.rename") ? (
				<RenameForm />
			) : (
				<p className="text-muted-foreground">
					{m.workspace_rename_owners_only({ name: workspace.name })}
				</p>
			)}
		</Page>
	);
}

function RenameForm() {
	const { _id: workspaceId, name, slug } = useWorkspace();
	const router = useRouter();
	const update = useSave(api.workspaces.update, { saved: m.saved });
	const form = useAppForm({
		defaultValues: { name },
		validators: { onChange: createWorkspaceSchema },
		onSubmit: changedSubmit(createWorkspaceSchema, async (changes) => {
			await update.mutateAsync({ workspaceId, ...changes });
			// The breadcrumbs and the browser tab show the name, too.
			await router.invalidate();
		}),
	});

	return (
		<FormRoot form={form}>
			<WorkspaceFields
				form={form}
				fields={{ name: "name" }}
				description={m.workspace_address_stays({ address: `/${slug}` })}
			/>
			<form.SubmitButton className="self-start">{m.save()}</form.SubmitButton>
		</FormRoot>
	);
}
