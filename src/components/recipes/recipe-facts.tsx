import { Clock } from "lucide-react";
import { ArchivedBadge } from "#/components/ingredients/archived-badge";
import { Badge } from "#/components/ui/badge";
import { formatMinutes } from "#/lib/format-minutes";
import type { RecipeRow } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

/** What helps to choose a recipe: how long it takes, and its tags. */
export function RecipeFacts({
	recipe: { totalMinutes, tags, archivedAt },
}: {
	recipe: Pick<RecipeRow, "totalMinutes" | "tags" | "archivedAt">;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2 empty:hidden">
			{totalMinutes !== undefined && (
				<Badge variant="secondary">
					<Clock aria-hidden />
					<span className="sr-only">{m.recipe_total_time()}</span>
					{formatMinutes(totalMinutes)}
				</Badge>
			)}
			{tags.map(({ _id, name }) => (
				<Badge key={_id} variant="outline">
					{name}
				</Badge>
			))}
			{archivedAt !== undefined && <ArchivedBadge />}
		</div>
	);
}
