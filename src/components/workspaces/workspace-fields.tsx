import { withFieldGroup } from "#/components/form/use-app-form";
import { m } from "#/paraglide/messages";

/** What someone fills in about a workspace, for creating and for changing it. */
export const WorkspaceFields = withFieldGroup({
	defaultValues: { name: "" },
	props: { description: undefined as string | undefined },
	render: ({ group, description }) => (
		<group.AppField name="name">
			{(field) => (
				<field.TextField
					label={m.field_workspace_name()}
					description={description}
					autoComplete="off"
				/>
			)}
		</group.AppField>
	),
});
