import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { Page } from "#/components/page";
import { SortableList } from "#/components/sortable-list";
import { Button } from "#/components/ui/button";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	foodCategoryIcons,
	foodCategoryLabels,
	orderFoodCategories,
} from "#/lib/food-categories";
import { m } from "#/paraglide/messages";
import { api } from "../../../../../convex/_generated/api";

export const Route = createFileRoute("/_authed/$workspace/settings/categories")(
	{
		loader: () => ({ crumb: m.categories_title() }),
		component: Categories,
	},
);

function Categories() {
	const workspace = useWorkspace();
	const workspaceId = workspace._id;
	const save = useSave(api.workspaces.updateCategoryOrder, { saved: m.saved });
	// Shows the new order while it's being saved, or items would jump back first.
	const { categoryOrder } = save.isPending ? save.variables : workspace;

	return (
		<Page
			title={m.categories_title()}
			actions={
				categoryOrder && (
					<ConfirmDialog
						trigger={
							<Button variant="outline">
								<RotateCcw />
								{m.categories_reset()}
							</Button>
						}
						title={m.categories_reset_title()}
						description={m.categories_reset_hint()}
						confirm={m.categories_reset()}
						onConfirm={() => save.mutate({ workspaceId, categoryOrder: null })}
					/>
				)
			}
		>
			<p className="text-muted-foreground">{m.categories_help()}</p>
			<SortableList
				label={m.categories_title()}
				items={orderFoodCategories(categoryOrder ?? undefined)}
				getId={(category) => category}
				getLabel={(category) => foodCategoryLabels[category]()}
				onReorder={(order) =>
					save.mutate({ workspaceId, categoryOrder: order })
				}
			>
				{(category) => (
					<span className="flex items-center gap-2">
						<MappedIcon icons={foodCategoryIcons} value={category} />
						{foodCategoryLabels[category]()}
					</span>
				)}
			</SortableList>
		</Page>
	);
}
