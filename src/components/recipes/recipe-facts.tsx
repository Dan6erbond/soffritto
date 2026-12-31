import { CalendarClock, Clock, Hand } from "lucide-react";
import { ArchivedBadge } from "#/components/ingredients/archived-badge";
import { Badge } from "#/components/ui/badge";
import { formatMinutes } from "#/lib/format-minutes";
import type { RecipeRow } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

/** What helps to choose a recipe: how long it takes, and its tags. */
export function RecipeFacts({
	recipe: {
		totalMinutes = 0,
		activeMinutes = 0,
		startsAhead,
		tags,
		archivedAt,
	},
}: {
	recipe: Pick<
		RecipeRow,
		"totalMinutes" | "activeMinutes" | "startsAhead" | "tags" | "archivedAt"
	>;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2 empty:hidden">
			{totalMinutes > 0 && (
				<Badge variant="secondary">
					<Clock aria-hidden />
					<span className="sr-only">{m.recipe_total_time()}</span>
					{formatMinutes(totalMinutes)}
				</Badge>
			)}
			{activeMinutes > 0 && activeMinutes < totalMinutes && (
				<Badge variant="secondary">
					<Hand aria-hidden />
					{m.recipe_active_time({ time: formatMinutes(activeMinutes) })}
				</Badge>
			)}
			{startsAhead && (
				<Badge variant="secondary">
					<CalendarClock aria-hidden />
					{m.recipe_starts_ahead()}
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
