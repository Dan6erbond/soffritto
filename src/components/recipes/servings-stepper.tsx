import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { parseNumber } from "#/lib/amounts";
import { formatNumber } from "#/lib/format-number";
import { recipeFieldsSchema } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

const { servings: servingsSchema } = recipeFieldsSchema.shape;

/** Cooks a recipe for more or fewer people, without changing it. */
export function ServingsStepper({
	servings,
	own,
	onChange,
}: {
	servings: number;
	/** The number that the recipe is written for. */
	own: number;
	onChange: (servings: number) => void;
}) {
	const id = useId();
	/** Only while someone types. */
	const [typed, setTyped] = useState<string>();
	const isScaled = servings !== own;

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Label htmlFor={id}>{m.recipe_servings()}</Label>
			<div className="flex items-center gap-1">
				<IconTooltip label={m.recipe_servings_fewer()}>
					<Button
						variant="outline"
						size="icon-sm"
						disabled={servings <= 1}
						onClick={() => onChange(Math.ceil(servings) - 1)}
					>
						<Minus />
					</Button>
				</IconTooltip>
				<Input
					id={id}
					className="h-7 w-14 text-center"
					inputMode="decimal"
					autoComplete="off"
					value={typed ?? formatNumber(servings, { useGrouping: false })}
					onChange={({ target }) => {
						setTyped(target.value);
						const { data } = servingsSchema.safeParse(
							parseNumber(target.value),
						);
						if (data) onChange(data);
					}}
					onBlur={() => setTyped(undefined)}
				/>
				<IconTooltip label={m.recipe_servings_more()}>
					<Button
						variant="outline"
						size="icon-sm"
						onClick={() => onChange(Math.floor(servings) + 1)}
					>
						<Plus />
					</Button>
				</IconTooltip>
			</div>
			{isScaled && (
				<Button variant="ghost" size="sm" onClick={() => onChange(own)}>
					{m.recipe_servings_reset({ count: formatNumber(own) })}
				</Button>
			)}
		</div>
	);
}
