import { createFileRoute, Link } from "@tanstack/react-router";
import { SignOutButton } from "#/components/auth/sign-out-button";
import { FocusedPage } from "#/components/focused-page";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { buttonVariants } from "#/components/ui/button";
import { WorkspaceFields } from "#/components/workspaces/workspace-fields";
import { useSave } from "#/hooks/use-save";
import { workspacesQuery } from "#/hooks/use-workspace";
import { workspaceLink } from "#/lib/links";
import { createWorkspaceSchema } from "#/lib/schemas/workspace";
import { workspaceSlugs } from "#/lib/slugs";
import { guessMeasureRegion } from "#/lib/units";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/workspaces/new")({
	loader: async ({ context }) => {
		const workspaces =
			await context.queryClient.ensureQueryData(workspacesQuery);
		return { crumb: m.workspace_new_title(), isFirst: workspaces.length === 0 };
	},
	component: NewWorkspace,
});

function addressHint(name: string) {
	const [slug] = workspaceSlugs(name);
	return name.trim()
		? m.workspace_address_hint({ address: `/${slug}` })
		: m.workspace_name_hint();
}

function NewWorkspace() {
	const { isFirst } = Route.useLoaderData();
	const navigate = Route.useNavigate();
	const create = useSave(api.workspaces.create, { saved: m.workspace_created });
	const form = useAppForm({
		defaultValues: { name: "" },
		validators: { onChange: createWorkspaceSchema },
		onSubmit: parsedSubmit(createWorkspaceSchema, async (values) => {
			const slug = await create.mutateAsync({
				...values,
				measureRegion: guessMeasureRegion(navigator.language),
			});
			await navigate(workspaceLink({ slug }));
		}),
	});

	return (
		<FocusedPage
			title={m.workspace_new_title()}
			footer={
				isFirst ? (
					<SignOutButton />
				) : (
					<Link to="/" className={buttonVariants({ variant: "outline" })}>
						{m.cancel()}
					</Link>
				)
			}
		>
			<FormRoot form={form}>
				<form.Subscribe selector={(state) => addressHint(state.values.name)}>
					{(description) => (
						<WorkspaceFields
							form={form}
							fields={{ name: "name" }}
							description={description}
						/>
					)}
				</form.Subscribe>
				<form.SubmitButton>{m.workspace_create()}</form.SubmitButton>
			</FormRoot>
		</FocusedPage>
	);
}
