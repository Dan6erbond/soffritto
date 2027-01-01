import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { EntityBadge } from "#/components/entities/entity-badge";
import { Section } from "#/components/section";
import { useWorkspace } from "#/hooks/use-workspace";
import type { ShownIngredient } from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** The recipes that need an ingredient. Nothing if there are none. */
export function UsedInRecipes({
	ingredientId,
}: {
	ingredientId: ShownIngredient["_id"];
}) {
	const { _id: workspaceId } = useWorkspace();
	const { data: recipes = [] } = useQuery(
		convexQuery(api.recipes.listWith, { workspaceId, item: { ingredientId } }),
	);
	if (recipes.length === 0) return null;

	return (
		<Section title={m.recipe_used_in()}>
			<ul className="flex flex-wrap gap-2">
				{recipes.map(({ _id }) => (
					<li key={_id} className="max-w-full">
						<EntityBadge kind="recipe" id={_id} />
					</li>
				))}
			</ul>
		</Section>
	);
}
