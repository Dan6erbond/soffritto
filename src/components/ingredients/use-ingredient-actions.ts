import { Archive, ArchiveRestore, type LucideIcon } from "lucide-react";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import type { ShownIngredient } from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

type IngredientAction = {
	label: string;
	icon: LucideIcon;
	isPending: boolean;
	run: () => void;
};

/** What people can do with an ingredient, besides editing it. Every member may. */
export function useIngredientActions({
	_id: ingredientId,
	archivedAt,
}: Pick<ShownIngredient, "_id" | "archivedAt">): IngredientAction[] {
	const { _id: workspaceId } = useWorkspace();
	const archive = useSave(api.ingredients.archive, {
		saved: m.ingredient_archived,
	});
	const restore = useSave(api.ingredients.restore, {
		saved: m.ingredient_restored,
	});

	return [
		archivedAt === undefined
			? {
					label: m.archive(),
					icon: Archive,
					isPending: archive.isPending,
					run: () => archive.mutate({ workspaceId, ingredientId }),
				}
			: {
					label: m.restore(),
					icon: ArchiveRestore,
					isPending: restore.isPending,
					run: () => restore.mutate({ workspaceId, ingredientId }),
				},
	];
}
