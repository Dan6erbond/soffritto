import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { IngredientView } from "#/components/ingredients/ingredient-view";
import { useIngredientActions } from "#/components/ingredients/use-ingredient-actions";
import { Button, buttonVariants } from "#/components/ui/button";
import { useIngredient } from "#/hooks/use-ingredient";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, editIngredientLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/ingredients/$id/")({
	component: ShowIngredient,
});

function ShowIngredient() {
	const workspace = useWorkspace();
	const ingredient = useIngredient(Route.useParams().id);
	const actions = useIngredientActions(ingredient);

	return (
		<>
			<IngredientView ingredient={ingredient} />
			<div className="mt-auto flex flex-wrap gap-2">
				<Link
					{...editIngredientLink(workspace, ingredient)}
					{...behindDrawer}
					className={buttonVariants()}
				>
					<Pencil />
					{m.edit()}
				</Link>
				{actions.map(({ label, icon: Icon, isPending, run }) => (
					<Button
						key={label}
						variant="outline"
						disabled={isPending}
						onClick={run}
					>
						<Icon />
						{label}
					</Button>
				))}
			</div>
		</>
	);
}
