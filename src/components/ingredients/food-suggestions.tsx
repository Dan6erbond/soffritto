import { X } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import { useSuggestedFoods } from "#/hooks/use-suggested-foods";
import { foodCategoryIcons } from "#/lib/food-categories";
import { foodSources } from "#/lib/food-sources";
import type { SuggestedFood } from "#/lib/schemas/food-data";
import { m } from "#/paraglide/messages";

/** Foods that match what someone types as a name, or the one they have picked. */
export function FoodSuggestions({
	text,
	food,
	onPick,
}: {
	text: string;
	food: SuggestedFood | undefined;
	onPick: (food: SuggestedFood | undefined) => void;
}) {
	return food ? (
		<div className="flex items-center justify-between gap-2 rounded-lg bg-muted py-1 pr-1 pl-3 text-sm">
			{m.food_linked({ name: foodSources[food.source].name })}
			<IconTooltip label={m.food_unlink()}>
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => onPick(undefined)}
				>
					<X />
				</Button>
			</IconTooltip>
		</div>
	) : (
		<Suggestions text={text} onPick={onPick} />
	);
}

function Suggestions({
	text,
	onPick,
}: {
	text: string;
	onPick: (food: SuggestedFood) => void;
}) {
	const localize = useLocalized();
	const { foods } = useSuggestedFoods(text);
	if (foods.length === 0) return null;

	return (
		<fieldset
			aria-label={m.foods_starter()}
			className="flex flex-wrap items-center gap-2"
		>
			<span className="text-sm text-muted-foreground">{m.foods_starter()}</span>
			{foods.map((food) => {
				const name = localize(food.name);
				return (
					<Button
						key={food._id}
						variant="outline"
						size="sm"
						lang={name?.language}
						onClick={() => onPick(food)}
					>
						<MappedIcon icons={foodCategoryIcons} value={food.category} />
						{name?.value}
					</Button>
				);
			})}
		</fieldset>
	);
}
