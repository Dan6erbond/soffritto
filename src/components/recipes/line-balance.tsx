import { AmountText } from "#/components/foods/amount-text";
import { Button } from "#/components/ui/button";
import type { Amount } from "#/lib/schemas/common/amount";
import { m } from "#/paraglide/messages";
import { type RecipePart, useRecipeParts } from "./recipe-parts";

/**
 * Says what the steps leave of a line, or that they need more than it has. Nothing in a
 * recipe whose steps don't say what they use.
 */
export function LineBalance({
	part: { id, food },
	onRaise,
}: {
	part: RecipePart;
	onRaise: (needed: Amount) => void;
}) {
	const { parts, isUsed, balanceOf } = useRecipeParts();
	const { left, missing, needed } = balanceOf(id) ?? {};
	const amountText = (amount: Amount) => (
		<AmountText amount={amount} measures={food.measures} withoutPiece />
	);

	if (missing && needed) {
		return (
			<p className="flex flex-wrap items-center gap-x-2 px-2.5 text-xs text-destructive">
				<span>
					{amountText(missing)} {m.recipe_line_missing()}
				</span>
				<Button variant="outline" size="xs" onClick={() => onRaise(needed)}>
					<span>
						{m.recipe_line_raise()} {amountText(needed)}
					</span>
				</Button>
			</p>
		);
	}
	if (!left || !parts.some((part) => isUsed(part.id))) return null;
	return (
		<p className="px-2.5 text-xs text-muted-foreground">
			{amountText(left)} {m.recipe_line_left()}
		</p>
	);
}
