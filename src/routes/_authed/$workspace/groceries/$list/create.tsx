import { createFileRoute } from "@tanstack/react-router";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { RouteDrawer } from "#/components/route-drawer";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, groceryListLink } from "#/lib/links";
import { createGroceryListSchema } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute(
	"/_authed/$workspace/groceries/$list/create",
)({
	loader: () => ({ crumb: m.groceries_list_add() }),
	component: CreateGroceryList,
});

function CreateGroceryList() {
	const { list } = Route.useParams();
	const navigate = Route.useNavigate();
	const workspace = useWorkspace();
	const { _id: workspaceId } = workspace;
	const open = (_id: string) =>
		navigate({ ...groceryListLink(workspace, { _id }), ...behindDrawer });
	const create = useSave(api.groceryLists.create, {
		saved: m.groceries_list_added,
	});
	const form = useAppForm({
		defaultValues: { name: "" },
		validators: { onSubmit: createGroceryListSchema },
		onSubmit: parsedSubmit(createGroceryListSchema, async ({ name }) => {
			await open(await create.mutateAsync({ workspaceId, name }));
		}),
	});

	return (
		<RouteDrawer title={m.groceries_list_add()} leave={() => void open(list)}>
			<FormRoot form={form}>
				<form.AppField name="name">
					{(field) => (
						<field.TextField label={m.field_name()} autoComplete="off" />
					)}
				</form.AppField>
				<form.SubmitButton>{m.groceries_list_add()}</form.SubmitButton>
			</FormRoot>
		</RouteDrawer>
	);
}
