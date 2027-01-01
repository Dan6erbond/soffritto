import { Archive, ArchiveRestore } from "lucide-react";
import type { RecordAction } from "#/components/action-buttons";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import type { ShownRecipe } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** What people can do with a recipe, besides editing it. Every member may. */
export function useRecipeActions({
	_id: recipeId,
	archivedAt,
}: Pick<ShownRecipe, "_id" | "archivedAt">): RecordAction[] {
	const { _id: workspaceId } = useWorkspace();
	const archive = useSave(api.recipes.archive, {
		saved: m.recipe_archived,
	});
	const restore = useSave(api.recipes.restore, {
		saved: m.recipe_restored,
	});

	return [
		archivedAt === undefined
			? {
					label: m.archive(),
					icon: Archive,
					isPending: archive.isPending,
					run: () => archive.mutate({ workspaceId, recipeId }),
				}
			: {
					label: m.restore(),
					icon: ArchiveRestore,
					isPending: restore.isPending,
					run: () => restore.mutate({ workspaceId, recipeId }),
				},
	];
}
